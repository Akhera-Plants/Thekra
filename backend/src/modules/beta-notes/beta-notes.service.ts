import { BadRequestException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type BetaNote } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { cleanReportNote } from '../quotes/quote-reports.service.js';
import type {
  AdminBetaNotesQueryDto,
  AdminUpdateBetaNoteDto,
  BetaNoteScreenshotDto,
  CreateBetaNoteDto,
  UpdateBetaNoteDto,
} from './dto/beta-note.dto.js';

/** Abuse limits of the public notes endpoints. Kept in the database, so they hold across serverless instances. */
export const BETA_NOTE_QUOTA = {
  perOwnerDay: 100,
  globalDay: 3000,
  adminPageSize: 50,
} as const;

const DAY_MS = 86_400_000;

/** Who is asking: the device key always, the account when signed in. Either one owns a note. */
export interface BetaNoteOwner {
  deviceKey: string;
  userId?: string;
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

@Injectable()
export class BetaNotesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateBetaNoteDto, owner: BetaNoteOwner, now = new Date()) {
    const body = requiredBody(dto.body);
    const since = new Date(now.getTime() - DAY_MS);
    const [mine, all] = await Promise.all([
      this.prisma.betaNote.count({ where: { ...ownerWhere(owner), createdAt: { gte: since } } }),
      this.prisma.betaNote.count({ where: { createdAt: { gte: since } } }),
    ]);
    if (mine >= BETA_NOTE_QUOTA.perOwnerDay || all >= BETA_NOTE_QUOTA.globalDay) {
      throw new HttpException({ code: 'NOTES_LIMIT', message: 'Too many notes today' }, HttpStatus.TOO_MANY_REQUESTS);
    }
    const row = await this.prisma.betaNote.create({
      data: {
        deviceKey: owner.deviceKey,
        userId: owner.userId ?? null,
        platform: dto.platform,
        path: dto.path,
        kind: dto.kind,
        body,
        anchors: dto.anchors.map((anchor) => ({ ...anchor })) as Prisma.InputJsonArray,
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

  /** The screenshot taken when the note was written; set once. */
  async setScreenshot(id: string, dto: BetaNoteScreenshotDto, owner: BetaNoteOwner): Promise<void> {
    const note = await this.findOwned(id, owner);
    if (note.screenshotType !== null) {
      throw new HttpException({ code: 'SCREENSHOT_EXISTS', message: 'The note already has a screenshot' }, HttpStatus.CONFLICT);
    }
    await this.prisma.betaNote.update({
      where: { id },
      data: { screenshot: Buffer.from(dto.image, 'base64'), screenshotType: dto.type },
    });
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
  private async findOwned(id: string, owner: BetaNoteOwner): Promise<Pick<BetaNote, 'screenshotType'>> {
    const note = await this.prisma.betaNote.findFirst({ where: { id, ...ownerWhere(owner) }, select: { screenshotType: true } });
    if (!note) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Note not found' });
    return note;
  }
}
