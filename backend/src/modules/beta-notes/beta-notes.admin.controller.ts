import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards/admin.guard.js';
import { BetaNotesService } from './beta-notes.service.js';
import { AdminBetaNotesQueryDto, AdminUpdateBetaNoteDto } from './dto/beta-note.dto.js';

/** The desk's «ملاحظات المختبِرين»: every tester's notes, newest first, with their screenshots and status. */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/beta-notes')
export class BetaNotesAdminController {
  constructor(private readonly notes: BetaNotesService) {}

  @Get()
  list(@Query() query: AdminBetaNotesQueryDto) {
    return this.notes.adminList(query);
  }

  @Get(':id/screenshot')
  async screenshot(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const { bytes, type } = await this.notes.adminScreenshot(id);
    return new StreamableFile(bytes, { type, disposition: 'inline' });
  }

  @Patch(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AdminUpdateBetaNoteDto) {
    return { data: await this.notes.adminUpdate(id, dto) };
  }
}
