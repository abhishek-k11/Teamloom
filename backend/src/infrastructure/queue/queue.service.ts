import { Injectable, Inject, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';
import { IQueueService, QueueJobs } from './queue.interface';

export const EMAILS_QUEUE = 'EMAILS_QUEUE';

@Injectable()
export class QueueService implements IQueueService {
  private readonly logger = new Logger(QueueService.name);

  constructor(@Inject(EMAILS_QUEUE) private readonly emailsQueue: Queue) {}

  /** Jobs wait here until a worker runs, and are tried again if they fail. */
  async addJob<N extends keyof QueueJobs>(
    name: N,
    data: QueueJobs[N],
  ): Promise<void> {
    await this.emailsQueue.add(name, data, {
      attempts: 5,
      backoff: { type: 'exponential', delay: 10_000 },
      removeOnComplete: true,
      removeOnFail: 100,
    });

    this.logger.debug(`Job enqueued: ${name}`);
  }
}
