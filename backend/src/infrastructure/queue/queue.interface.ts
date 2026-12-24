export const QUEUE_SERVICE = 'QUEUE_SERVICE';

/** Work handed to the worker process, by job name. */
export interface QueueJobs {
  'payment-failed-email': {
    to: string;
    organizationName: string;
    gracePeriodEndsAt: string;
  };
}

export interface IQueueService {
  addJob<N extends keyof QueueJobs>(name: N, data: QueueJobs[N]): Promise<void>;
}
