import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BetaNotesAdminController } from './beta-notes.admin.controller.js';
import { BetaNotesController } from './beta-notes.controller.js';
import { BetaNotesService } from './beta-notes.service.js';

/** Beta testers' notes on the web and the app (the «ملاحظة» button), and the desk that reads them. */
@Module({
  imports: [AuthModule],
  controllers: [BetaNotesController, BetaNotesAdminController],
  providers: [BetaNotesService],
})
export class BetaNotesModule {}
