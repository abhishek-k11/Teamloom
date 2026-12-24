import { Module, Global } from '@nestjs/common';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../redis';
import { QueueService, EMAILS_QUEUE } from './queue.service';
import { QUEUE_SERVICE } from './queue.interface';

@Global()
@Module({
  providers: [
    {
      provide: EMAILS_QUEUE,
      inject: [REDIS_CLIENT],
      useFactory: (redis: Redis) => new Queue('emails', { connection: redis }),
    },
    {
      provide: QUEUE_SERVICE,
      useClass: QueueService,
    },
  ],
  exports: [QUEUE_SERVICE],
})
export class QueueProducerModule {}
