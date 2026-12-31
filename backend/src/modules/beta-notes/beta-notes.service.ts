import { createHmac } from 'node:crypto';
import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type BetaNote } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { cleanReportNote } from '../quotes/quote-reports.service.js';
import type {
  AdminBetaNotesQueryDto,
  AdminUpdateBetaNoteDto,
  BetaNoteScreenshotDto,
  CreateBetaNoteDto,
  UpdateBetaNoteDto,
} from './dto/beta-note.dto.js';

/**
 * Abuse limits of the public notes endpoints, kept in the database so they hold across serverless instances. They
 * count by the address (for the day) and, when signed in, by the account too; never by the device key, which the
 * client chooses. A note has at most one screenshot, so a writer's screenshots stay under his note limit; the
 * screenshot caps keep the table from filling the database (at most 200 KB each).
 */
export const BETA_NOTE_QUOTA = {
  perWriterDay: 60,
  globalDay: 600,
  screenshotsPerDay: 200,
  screenshotsStored: 1500,
  adminPageSize: 50,
} as const;

const DAY_MS = 86_400_000;

/**
 * Screens that name the member's sins: «تخفّف» (the app's sin-program, moment and loops, the site's leave-sin pages) and
 * the site's «توباتي» page (the app's «توباتي» tab sends `/habits` and skips the screenshot itself). A note there is kept
 * as text only: no screenshot and no text of the marked element, which could name the sin (W1-15).
 */
const PRIVATE_NOTE_PATH = /^(?:\/(?:ar|en))?\/practice\/(?:sin-program|moment|loops|leave-sin|tawba)(?:[-/?#]|$)/;

export function isPrivateNotePath(path: string): boolean {
  return PRIVATE_NOTE_PATH.test(path);
}

/** The anchors as stored: on a private screen without the marked element's text. */
function storedAnchors(dto: CreateBetaNoteDto): object[] {
  if (!isPrivateNotePath(dto.path)) return dto.anchors.map((anchor) => ({ ...anchor }));
  return dto.anchors.map((anchor) => {
    const kept: Record<string, unknown> = { ...anchor };
    delete kept['text'];
    return kept;
  });
}

/** Who is asking: the device key always, the account when signed in. Either one owns a note. */
export interface BetaNoteOwner {
  deviceKey: string;
  userId?: string;
  /** The client address (Express `req.ip`), only hashed for the limits. */
  ip?: string;
}

/** Every column except the screenshot bytes, which only the desk reads, one at a time. */
const PUBLIC_SELECT = {
  id: true,
  platform: true,
  path: true,
  kind: true,
  body: true,
  anchors: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  screenshotType: true,
} satisfies Prisma.BetaNoteSelect;

const ADMIN_SELECT = {
  ...PUBLIC_SELECT,
  viewport: true,
  appVersion: true,
  ownerNote: true,
  userId: true,
  deviceKey: true,
} satisfies Prisma.BetaNoteSelect;

type PublicRow = Prisma.BetaNoteGetPayload<{ select: typeof PUBLIC_SELECT }>;
type AdminRow = Prisma.BetaNoteGetPayload<{ select: typeof ADMIN_SELECT }>;

function toPublic({ screenshotType, ...row }: PublicRow) {
  return { ...row, hasScreenshot: screenshotType !== null };
}

function toAdmin({ screenshotType, deviceKey, ...row }: AdminRow) {
  // The device key is a bearer secret of the tester's browser: the desk gets a short tag to group notes, not the key.
  return { ...row, hasScreenshot: screenshotType !== null, device: deviceKey.slice(0, 8) };
}

function requiredBody(body: string): string {
  const cleaned = cleanReportNote(body);
  if (!cleaned) throw new BadRequestException({ code: 'NOTE_BODY_REQUIRED', message: 'The note is empty' });
  return cleaned;
}

function ownerWhere(owner: BetaNoteOwner): Prisma.BetaNoteWhereInput {
  return owner.userId ? { OR: [{ deviceKey: owner.deviceKey }, { userId: owner.userId }] } : { deviceKey: owner.deviceKey };
}

/** The first bytes of each accepted image type, so a screenshot is the image it says it is. */
function isImageOfType(bytes: Buffer, type: BetaNoteScreenshotDto['type']): boolean {
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === 'image/png') return bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  return bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP';
}

function tooMany(): HttpException {
  return new HttpException({ code: 'NOTES_LIMIT', message: 'Too many notes today' }, HttpStatus.TOO_MANY_REQUESTS);
}

@Injectable()
export class BetaNotesService {
  private readonly hashKey: Buffer;
  private readonly isOpen: boolean;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<EnvironmentVariables>,
  ) {
    this.isOpen = config.get('BETA_NOTES_OPEN') !== 'false';
    // Derived from the access-token secret, as the quote reports' key: no new environment variable.
    const secret = config.get('JWT_ACCESS_SECRET') ?? '';
    this.hashKey = createHmac('sha256', secret).update('thekra:beta-note-writer:v1').digest();
  }

  /** The writer's address for that UTC day, as a keyed hash (the address itself is never stored). */
  writerKey(owner: BetaNoteOwner, now: Date): string {
    const value = `ip:${owner.ip ?? 'unknown'}:${now.toISOString().slice(0, 10)}`;
    return `a:${createHmac('sha256', this.hashKey).update(value).digest('hex').slice(0, 32)}`;
  }

  /** Notes can be closed for every device (BETA_NOTES_OPEN=false); what is already stored stays readable. */
  private assertOpen(): void {
    if (!this.isOpen) throw new ForbiddenException({ code: 'NOTES_CLOSED', message: 'Notes are closed' });
  }

  async create(dto: CreateBetaNoteDto, owner: BetaNoteOwner, now = new Date()) {
    this.assertOpen();
    const body = requiredBody(dto.body);
    const writerKey = this.writerKey(owner, now);
    const since = new Date(now.getTime() - DAY_MS);
    const [byAddress, byAccount, all] = await Promise.all([
      this.prisma.betaNote.count({ where: { writerKey, createdAt: { gte: since } } }),
      owner.userId ? this.prisma.betaNote.count({ where: { userId: owner.userId, createdAt: { gte: since } } }) : 0,
      this.prisma.betaNote.count({ where: { createdAt: { gte: since } } }),
    ]);
    const perWriter = BETA_NOTE_QUOTA.perWriterDay;
    if (byAddress >= perWriter || byAccount >= perWriter || all >= BETA_NOTE_QUOTA.globalDay) throw tooMany();
    const row = await this.prisma.betaNote.create({
      data: {
        deviceKey: owner.deviceKey,
        writerKey,
        userId: owner.userId ?? null,
        platform: dto.platform,
        path: dto.path,
        kind: dto.kind,
        body,
        anchors: storedAnchors(dto) as Prisma.InputJsonArray,
        viewport: dto.viewport ? { width: dto.viewport.width, height: dto.viewport.height } : Prisma.JsonNull,
        appVersion: dto.appVersion ?? null,
      },
      select: PUBLIC_SELECT,
    });
    return toPublic(row);
  }

  async listMine(owner: BetaNoteOwner, path?: string) {
    const rows = await this.prisma.betaNote.findMany({
      where: { ...ownerWhere(owner), ...(path ? { path } : {}) },
      orderBy: { createdAt: 'asc' },
      select: PUBLIC_SELECT,
    });
    return rows.map(toPublic);
  }

  async update(id: string, dto: UpdateBetaNoteDto, owner: BetaNoteOwner) {
    this.assertOpen();
    await this.findOwned(id, owner);
    const row = await this.prisma.betaNote.update({
      where: { id },
      data: { ...(dto.kind ? { kind: dto.kind } : {}), ...(dto.body !== undefined ? { body: requiredBody(dto.body) } : {}) },
      select: PUBLIC_SELECT,
    });
    return toPublic(row);
  }

  async remove(id: string, owner: BetaNoteOwner): Promise<void> {
    await this.findOwned(id, owner);
    await this.prisma.betaNote.delete({ where: { id } });
  }

  /** The screenshot taken when the note was written; set once, within the daily and the stored caps. */
  async setScreenshot(id: string, dto: BetaNoteScreenshotDto, owner: BetaNoteOwner, now = new Date()): Promise<void> {
    this.assertOpen();
    const bytes = Buffer.from(dto.image, 'base64');
    if (!isImageOfType(bytes, dto.type)) {
      throw new BadRequestException({ code: 'SCREENSHOT_INVALID', message: 'The screenshot is not a valid image' });
    }
    const note = await this.findOwned(id, owner);
    if (isPrivateNotePath(note.path)) {
      throw new BadRequestException({ code: 'SCREENSHOT_NOT_ALLOWED', message: 'Notes on this screen are kept as text only' });
    }
    if (note.screenshotType !== null) {
      throw new HttpException({ code: 'SCREENSHOT_EXISTS', message: 'The note already has a screenshot' }, HttpStatus.CONFLICT);
    }
    const [today, stored] = await Promise.all([
      this.prisma.betaNote.count({ where: { screenshotAt: { gte: new Date(now.getTime() - DAY_MS) } } }),
      this.prisma.betaNote.count({ where: { screenshotAt: { not: null } } }),
    ]);
    if (today >= BETA_NOTE_QUOTA.screenshotsPerDay || stored >= BETA_NOTE_QUOTA.screenshotsStored) throw tooMany();
    // Conditional, so two requests at once cannot both attach a picture to the same note.
    const { count } = await this.prisma.betaNote.updateMany({
      where: { id, screenshotType: null },
      data: { screenshot: bytes, screenshotType: dto.type, screenshotAt: now },
    });
    if (count === 0) {
      throw new HttpException({ code: 'SCREENSHOT_EXISTS', message: 'The note already has a screenshot' }, HttpStatus.CONFLICT);
    }
  }

  async adminList(query: AdminBetaNotesQueryDto) {
    const where: Prisma.BetaNoteWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.platform ? { platform: query.platform } : {}),
      ...(query.kind ? { kind: query.kind } : {}),
    };
    const page = query.page ?? 1;
    const [rows, total] = await Promise.all([
      this.prisma.betaNote.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * BETA_NOTE_QUOTA.adminPageSize,
        take: BETA_NOTE_QUOTA.adminPageSize,
        select: ADMIN_SELECT,
      }),
      this.prisma.betaNote.count({ where }),
    ]);
    const limit = BETA_NOTE_QUOTA.adminPageSize;
    const totalPages = Math.ceil(total / limit);
    return { data: rows.map(toAdmin), meta: { page, limit, total, totalPages, hasNext: page < totalPages } };
  }

  async adminScreenshot(id: string): Promise<{ bytes: Uint8Array; type: string }> {
    const row = await this.prisma.betaNote.findUnique({ where: { id }, select: { screenshot: true, screenshotType: true } });
    if (!row?.screenshot || !row.screenshotType) throw new NotFoundException({ code: 'NOT_FOUND', message: 'No screenshot' });
    return { bytes: row.screenshot, type: row.screenshotType };
  }

  async adminUpdate(id: string, dto: AdminUpdateBetaNoteDto) {
    const exists = await this.prisma.betaNote.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Note not found' });
    const row = await this.prisma.betaNote.update({
      where: { id },
      data: {
        ...(dto.status ? { status: dto.status } : {}),
        ...(dto.ownerNote !== undefined ? { ownerNote: cleanReportNote(dto.ownerNote) } : {}),
      },
      select: ADMIN_SELECT,
    });
    return toAdmin(row);
  }

  /** 404 for a note that is missing or belongs to someone else, so ids cannot be probed. */
  private async findOwned(id: string, owner: BetaNoteOwner): Promise<Pick<BetaNote, 'screenshotType' | 'path'>> {
    const note = await this.prisma.betaNote.findFirst({ where: { id, ...ownerWhere(owner) }, select: { screenshotType: true, path: true } });
    if (!note) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Note not found' });
    return note;
  }
}
