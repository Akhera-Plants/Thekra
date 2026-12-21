import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards/admin.guard.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { UsersService } from './users.service.js';

/** The desk's «المستخدمون»: every account, newest first. Read-only, and for ADMIN accounts only. */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/users')
export class UsersAdminController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.users.adminList(query);
  }
}
