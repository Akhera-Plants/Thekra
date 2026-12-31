import { Controller, Get, Query } from '@nestjs/common';
import { PUBLIC_CACHE, PublicCache } from '../../common/http/public-cache.js';
import { PracticeEvidenceQueryDto } from './dto/practice-evidence-query.dto.js';
import { PracticeMethodService } from './practice-method.service.js';
import { PracticeService } from './practice.service.js';

@Controller('practice')
export class PracticeController {
  constructor(
    private readonly practiceService: PracticeService,
    private readonly methodService: PracticeMethodService,
  ) {}

  /** The numbers of «منهجية الزلّات» in force (owner 2026-12-21); the apps keep their defaults until this answers. */
  @Get('method')
  @PublicCache(PUBLIC_CACHE.daily)
  async method() {
    return { data: (await this.methodService.current()).config };
  }

  /** The reviewed catalog: occasions, habit units and sin programs (deed-schedules.yaml, sin-programs.yaml). */
  @Get('catalog')
  @PublicCache(PUBLIC_CACHE.reference)
  catalog() {
    return this.practiceService.catalog();
  }

  /** Published texts for catalog evidence ids; unknown or unpublished ids are left out. */
  @Get('evidence')
  @PublicCache(PUBLIC_CACHE.quote)
  evidence(@Query() query: PracticeEvidenceQueryDto) {
    return this.practiceService.evidence(query.ids, query.lang ?? 'ar');
  }
}
