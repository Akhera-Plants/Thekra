import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards/admin.guard.js';
import { UpdatePracticeMethodDto } from './dto/update-practice-method.dto.js';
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

  @Patch()
  async update(@Body() dto: UpdatePracticeMethodDto) {
    return { data: await this.service.adminUpdate(dto.config) };
  }
}
