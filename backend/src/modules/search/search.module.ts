import { Module } from '@nestjs/common';
import { GoodDeedsModule } from '../good-deeds/good-deeds.module.js';
import { ImanBranchesModule } from '../iman-branches/iman-branches.module.js';
import { QuotesModule } from '../quotes/quotes.module.js';
import { SinsModule } from '../sins/sins.module.js';
import { TaxonomyModule } from '../taxonomy/taxonomy.module.js';
import { SearchController } from './search.controller.js';
import { SearchService } from './search.service.js';
import { SearchTopicsService } from './search-topics.service.js';

@Module({
  imports: [QuotesModule, SinsModule, GoodDeedsModule, ImanBranchesModule, TaxonomyModule],
  controllers: [SearchController],
  providers: [SearchService, SearchTopicsService],
})
export class SearchModule {}
