import { HttpException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { BETA_NOTE_QUOTA, BetaNotesService, isPrivateNotePath } from './beta-notes.service.js';
import type { CreateBetaNoteDto } from './dto/beta-note.dto.js';

const DEVICE = '11111111-1111-4111-8111-111111111111';
const NOTE = '22222222-2222-4222-8222-222222222222';
const ROW = {
  id: NOTE,
  platform: 'web',
  path: '/good-deeds',
  kind: 'WORDING',
  body: 'نص',
  anchors: [{ selector: '#page-title', text: 'العبادات' }],
  status: 'NEW',
  createdAt: new Date(),
  updatedAt: new Date(),
  screenshotType: null,
};

const statusOf = (error: unknown) => (error as HttpException).getStatus();
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]).toString('base64');

function setup(open = 'true') {
  const prisma = {
    betaNote: {
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn().mockResolvedValue(ROW),
      findMany: vi.fn().mockResolvedValue([ROW]),
      findFirst: vi.fn().mockResolvedValue({ screenshotType: null, path: '/good-deeds' }),
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue(ROW),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      delete: vi.fn().mockResolvedValue(ROW),
    },
  };
  const get = (key: string) => (key === 'BETA_NOTES_OPEN' ? open : 'test-access-secret');
  const config = { get: vi.fn(get) } as unknown as ConfigService;
  return { prisma, service: new BetaNotesService(prisma as unknown as PrismaService, config as never) };
}

const draft = (body = '  نص  '): CreateBetaNoteDto => ({
  deviceKey: DEVICE,
  platform: 'web',
  path: '/good-deeds',
  kind: 'WORDING',
  body,
  anchors: [{ selector: '#page-title', text: 'العبادات' }],
});

describe('BetaNotesService', () => {
  it('stores a trimmed note for the device and the account, and never returns the screenshot', async () => {
    const { prisma, service } = setup();
    const note = await service.create(draft(), { deviceKey: DEVICE, userId: 'u1' });
    expect(prisma.betaNote.create.mock.calls[0][0].data).toMatchObject({ deviceKey: DEVICE, userId: 'u1', body: 'نص' });
    expect(note).toMatchObject({ id: NOTE, hasScreenshot: false });
    expect(note).not.toHaveProperty('screenshot');
  });

  it('takes no new note, edit or screenshot once notes are closed, but still lists and deletes', async () => {
    const { prisma, service } = setup('false');
    const owner = { deviceKey: DEVICE };
    const closed = { status: 403, response: { code: 'NOTES_CLOSED' } };
    await expect(service.create(draft(), owner)).rejects.toMatchObject(closed);
    await expect(service.update(NOTE, { deviceKey: DEVICE, body: 'نص' }, owner)).rejects.toMatchObject(closed);
    await expect(service.setScreenshot(NOTE, { deviceKey: DEVICE, type: 'image/jpeg', image: JPEG }, owner)).rejects.toMatchObject(closed);
    expect(prisma.betaNote.create).not.toHaveBeenCalled();
    await expect(service.listMine(owner)).resolves.toHaveLength(1);
    await expect(service.remove(NOTE, owner)).resolves.toBeUndefined();
  });

  it('refuses an empty note', async () => {
    const { service } = setup();
    await expect(service.create(draft('  \n '), { deviceKey: DEVICE })).rejects.toMatchObject({ status: 400 });
  });

  it('answers 429 once the writer reached the daily cap', async () => {
    const { prisma, service } = setup();
    prisma.betaNote.count.mockResolvedValueOnce(BETA_NOTE_QUOTA.perWriterDay).mockResolvedValueOnce(0);
    const error = await service.create(draft(), { deviceKey: DEVICE, ip: '1.2.3.4' }).catch((e: unknown) => e);
    expect(statusOf(error)).toBe(429);
  });

  it('counts the limit by address or account, so a new device key does not reset it', async () => {
    const { service } = setup();
    const now = new Date('2026-12-13T10:00:00Z');
    const other = '33333333-3333-4333-8333-333333333333';
    expect(service.writerKey({ deviceKey: DEVICE, ip: '1.2.3.4' }, now)).toBe(service.writerKey({ deviceKey: other, ip: '1.2.3.4' }, now));
    expect(service.writerKey({ deviceKey: DEVICE, ip: '1.2.3.4' }, now)).not.toContain('1.2.3.4');
  });

  it('lists only the notes of this device, or of this account when signed in', async () => {
    const { prisma, service } = setup();
    await service.listMine({ deviceKey: DEVICE }, '/good-deeds');
    expect(prisma.betaNote.findMany.mock.calls[0][0].where).toEqual({ deviceKey: DEVICE, path: '/good-deeds' });
    await service.listMine({ deviceKey: DEVICE, userId: 'u1' });
    expect(prisma.betaNote.findMany.mock.calls[1][0].where).toEqual({ OR: [{ deviceKey: DEVICE }, { userId: 'u1' }] });
  });

  it('answers 404 when someone else edits or deletes a note', async () => {
    const { prisma, service } = setup();
    prisma.betaNote.findFirst.mockResolvedValue(null);
    await expect(service.update(NOTE, { deviceKey: DEVICE, body: 'x' }, { deviceKey: DEVICE })).rejects.toMatchObject({ status: 404 });
    await expect(service.remove(NOTE, { deviceKey: DEVICE })).rejects.toMatchObject({ status: 404 });
    expect(prisma.betaNote.update).not.toHaveBeenCalled();
    expect(prisma.betaNote.delete).not.toHaveBeenCalled();
  });

  it('W1-15: on «تخفّف» screens keeps the note as text only (no element text, no screenshot)', async () => {
    const { prisma, service } = setup();
    await service.create({ ...draft(), path: '/ar/practice/leave-sin/program' }, { deviceKey: DEVICE });
    expect(prisma.betaNote.create.mock.calls[0][0].data.anchors).toEqual([{ selector: '#page-title' }]);
    prisma.betaNote.findFirst.mockResolvedValue({ screenshotType: null, path: '/practice/sin-program' });
    const error = await service
      .setScreenshot(NOTE, { deviceKey: DEVICE, type: 'image/jpeg', image: JPEG }, { deviceKey: DEVICE })
      .catch((e: unknown) => e);
    expect(statusOf(error)).toBe(400);
    expect(prisma.betaNote.updateMany).not.toHaveBeenCalled();
    for (const path of ['/practice/moment', '/practice/loops', '/en/practice/leave-sin', '/ar/practice/tawba']) {
      expect(isPrivateNotePath(path)).toBe(true);
    }
    for (const path of ['/practice/habits', '/ar/sins/ghiba', '/practice/leave', '/practice/tawbah']) expect(isPrivateNotePath(path)).toBe(false);
  });

  it('keeps the first screenshot and refuses a second', async () => {
    const { prisma, service } = setup();
    await service.setScreenshot(NOTE, { deviceKey: DEVICE, type: 'image/jpeg', image: JPEG }, { deviceKey: DEVICE });
    expect(prisma.betaNote.updateMany.mock.calls[0][0]).toMatchObject({ where: { id: NOTE, screenshotType: null }, data: { screenshotType: 'image/jpeg' } });
    prisma.betaNote.findFirst.mockResolvedValue({ screenshotType: 'image/jpeg', path: '/good-deeds' });
    const error = await service
      .setScreenshot(NOTE, { deviceKey: DEVICE, type: 'image/jpeg', image: JPEG }, { deviceKey: DEVICE })
      .catch((e: unknown) => e);
    expect(statusOf(error)).toBe(409);
  });

  it('refuses bytes that are not the declared image, and screenshots past the stored cap', async () => {
    const { prisma, service } = setup();
    const notImage = await service
      .setScreenshot(NOTE, { deviceKey: DEVICE, type: 'image/jpeg', image: 'aGk=' }, { deviceKey: DEVICE })
      .catch((e: unknown) => e);
    expect(statusOf(notImage)).toBe(400);
    prisma.betaNote.count.mockResolvedValueOnce(0).mockResolvedValueOnce(BETA_NOTE_QUOTA.screenshotsStored);
    const full = await service
      .setScreenshot(NOTE, { deviceKey: DEVICE, type: 'image/jpeg', image: JPEG }, { deviceKey: DEVICE })
      .catch((e: unknown) => e);
    expect(statusOf(full)).toBe(429);
    expect(prisma.betaNote.updateMany).not.toHaveBeenCalled();
  });

  it('applies the account limit as well as the address limit', async () => {
    const { prisma, service } = setup();
    prisma.betaNote.count.mockResolvedValueOnce(0).mockResolvedValueOnce(BETA_NOTE_QUOTA.perWriterDay).mockResolvedValueOnce(0);
    const error = await service.create(draft(), { deviceKey: DEVICE, userId: 'u1', ip: '5.5.5.5' }).catch((e: unknown) => e);
    expect(statusOf(error)).toBe(429);
  });

  it('gives the desk a short device tag, not the device key', async () => {
    const { prisma, service } = setup();
    prisma.betaNote.findMany.mockResolvedValue([{ ...ROW, viewport: null, appVersion: null, ownerNote: null, userId: null, deviceKey: DEVICE }]);
    prisma.betaNote.count.mockResolvedValue(1);
    const { data } = await service.adminList({});
    expect(data[0]).toMatchObject({ device: DEVICE.slice(0, 8) });
    expect(data[0]).not.toHaveProperty('deviceKey');
  });
});
