import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards/admin.guard.js';
import { setCreated } from '../../common/http/set-created.js';
import { CreateNotificationTextDto, SetNotificationKindDto, UpdateNotificationDraftDto } from './dto/notification-text.dto.js';
import { NotificationTextsService } from './notification-texts.service.js';

/**
 * «مراجعة التنبيهات» (owner, 2026-12-21): every notification kind, its switch for everyone, and its texts, each
 * written as a draft and served only once approved. The app and the site see a change within the CDN window
 * (PUBLIC_CACHE.content); the app applies it when it plans its notifications again.
 */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/notification-texts')
export class NotificationTextsAdminController {
  constructor(private readonly service: NotificationTextsService) {}

  @Get()
  async overview() {
    return { data: await this.service.adminOverview() };
  }

  @Put('kinds/:kind')
  async setKind(@Param('kind') kind: string, @Body() dto: SetNotificationKindDto) {
    return { data: await this.service.setKindEnabled(kind, dto.enabled) };
  }

  @Post()
  async create(@Body() dto: CreateNotificationTextDto, @Res({ passthrough: true }) res: Response) {
    const text = await this.service.create(dto.kind, dto.words, dto.approve);
    setCreated(res, `/v1/admin/notification-texts/${text.id}`);
    return { data: text };
  }

  @Patch(':id')
  async updateDraft(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateNotificationDraftDto) {
    return { data: await this.service.updateDraft(id, dto.words) };
  }

  @Post(':id/approve')
  async approve(@Param('id', ParseUUIDPipe) id: string) {
    return { data: await this.service.approve(id) };
  }

  @Delete(':id/draft')
  @HttpCode(HttpStatus.NO_CONTENT)
  discardDraft(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.discardDraft(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
