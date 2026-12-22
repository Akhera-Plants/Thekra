import { resolve } from 'node:path';
import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readMailConfig, type MailConfig } from './mail-config.js';
import { MAIL_CONFIG } from './mail.constants.js';
import { BrevoMailTransport, DisabledMailTransport, FileMailTransport, MailTransport } from './mail-transport.js';

const DEV_MAIL_DIRECTORY = '.dev-mail';

/** Account e-mail (docs/deploy/VERCEL.md § Account e-mail). Without its variables the API still starts, with a warning. */
@Module({
  providers: [
    {
      provide: MAIL_CONFIG,
      inject: [ConfigService],
      useFactory: (config: ConfigService): MailConfig => {
        const mail = readMailConfig(config);
        if (mail.mode === 'off' && config.get<string>('NODE_ENV') !== 'test') {
          new Logger('MailModule').warn(`Account e-mail is off; missing or malformed: ${mail.missing.join(', ')}`);
        }
        return mail;
      },
    },
    {
      provide: MailTransport,
      inject: [MAIL_CONFIG],
      useFactory: (config: MailConfig): MailTransport => {
        if (config.mode === 'brevo') return new BrevoMailTransport(config);
        if (config.mode === 'file') return new FileMailTransport(resolve(process.cwd(), DEV_MAIL_DIRECTORY));
        return new DisabledMailTransport();
      },
    },
  ],
  exports: [MAIL_CONFIG, MailTransport],
})
export class MailModule {}
