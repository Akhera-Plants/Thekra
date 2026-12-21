import { Module } from '@nestjs/common';
import { NotificationTextsAdminController } from './notification-texts.admin.controller.js';
import { NotificationTextsController } from './notification-texts.controller.js';
import { NotificationTextsService } from './notification-texts.service.js';

/**
 * «مراجعة التنبيهات» (owner, 2026-12-21). It does not import AuthModule: AuthModule imports PushModule, which reads the
 * approved words from here, and the guards need nothing from AuthModule's providers (as in PushModule).
 */
@Module({
  controllers: [NotificationTextsController, NotificationTextsAdminController],
  providers: [NotificationTextsService],
  exports: [NotificationTextsService],
})
export class NotificationTextsModule {}
