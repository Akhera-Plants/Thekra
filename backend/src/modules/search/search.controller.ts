import { Controller, Get, Query } from '@nestjs/common';
import { PUBLIC_CACHE, PublicCache } from '../../common/http/public-cache.js';
import { SearchQueryDto } from './dto/search-query.dto.js';
import { SearchService } from './search.service.js';

@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  /** Global search: texts (keyset-paged), good deeds, sins and topics, with every chip's count on the first page. */
  @Get()
  @PublicCache(PUBLIC_CACHE.search)
  find(@Query() query: SearchQueryDto) {
    return this.search.search(query);
  }
}
