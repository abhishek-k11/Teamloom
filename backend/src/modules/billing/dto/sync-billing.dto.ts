import { IsOptional, IsString, Matches } from 'class-validator';

export class SyncBillingDto {
  /** Set when returning from checkout; without it the known subscription is read again. */
  @IsOptional()
  @IsString()
  @Matches(/^cs_[A-Za-z0-9_]{1,250}$/)
  sessionId?: string;
}
