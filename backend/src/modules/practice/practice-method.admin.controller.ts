import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards/admin.guard.js';
import { PutPracticeMethodDto } from './dto/put-practice-method.dto.js';
import { PracticeMethodService } from './practice-method.service.js';

/** The desk's numbers of «منهجية الزلّات». The apps see a change within the CDN window of /v1/practice/method. */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/practice-method')
export class PracticeMethodAdminController {
  constructor(private readonly service: PracticeMethodService) {}

  @Get()
  async view() {
    return { data: await this.service.adminView() };
  }

  @Put()
  async put(@Body() dto: PutPracticeMethodDto) {
    return { data: await this.service.adminPut(dto.config) };
  }
}
