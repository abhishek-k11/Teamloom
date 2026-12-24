import {
  Injectable,
  Inject,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../redis';
import { MailService } from '../../../modules/mail/mail.service';
import { QueueJobs } from '../queue.interface';

/** Sends emails that must not be lost, and tries again if the mail server is down. */
@Injectable()
export class EmailWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailWorker.name);
  private worker: Worker;

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly mailService: MailService,
  ) {}

  onModuleInit() {
    this.worker = new Worker('emails', (job) => this.process(job), {
      connection: this.redis,
    });

    this.worker.on('failed', (job, error) => {
      this.logger.error(
        `Job ${job?.name} ${job?.id} failed (attempt ${job?.attemptsMade}): ${error.message}`,
      );
    });

    this.logger.log('Email worker started');
  }

  private async process(job: Job): Promise<void> {
    switch (job.name) {
      case 'payment-failed-email':
        await this.mailService.sendPaymentFailedEmail(
          job.data as QueueJobs['payment-failed-email'],
        );
        break;
      default:
        throw new Error(`Unknown job: ${job.name}`);
    }
  }

  async onModuleDestroy() {
    await this.worker?.close();
  }
}
