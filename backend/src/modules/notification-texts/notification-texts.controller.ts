import { Controller, Get } from '@nestjs/common';
import { PUBLIC_CACHE, PublicCache } from '../../common/http/public-cache.js';
import { NotificationTextsService } from './notification-texts.service.js';

/**
 * The words approved at «مراجعة التنبيهات» and the kinds stopped there, read by the app before it plans its local
 * notifications (practice-core `parseNotificationCopy`). Same for every user and language.
 */
@Controller('notification-texts')
export class NotificationTextsController {
  constructor(private readonly service: NotificationTextsService) {}

  @Get()
  @PublicCache(PUBLIC_CACHE.content)
  async findAll() {
    return { data: await this.service.publicCopy() };
  }
}
