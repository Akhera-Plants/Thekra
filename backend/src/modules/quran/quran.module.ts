import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { QuotesModule } from '../quotes/quotes.module.js';
import { QuranController } from './quran.controller.js';
import { QuranService } from './quran.service.js';
import { QuotedVersesInterceptor } from './quoted-verses.interceptor.js';
import { QuotedVersesService } from './quoted-verses.service.js';

@Module({
  imports: [QuotesModule],
  controllers: [QuranController],
  providers: [QuranService, QuotedVersesService, { provide: APP_INTERCEPTOR, useClass: QuotedVersesInterceptor }],
  exports: [QuranService],
})
export class QuranModule {}
