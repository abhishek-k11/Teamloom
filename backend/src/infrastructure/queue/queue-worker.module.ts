import { Module } from '@nestjs/common';
import { MailModule } from '../../modules/mail/mail.module';
import { EmailWorker } from './workers/email.worker';

@Module({
  imports: [MailModule],
  providers: [EmailWorker],
})
export class QueueWorkerModule {}
