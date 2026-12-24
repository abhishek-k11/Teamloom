import Link from 'next/link';
import { ApiError } from '@/types';
import { getErrorMessage } from '@/lib/utils/error-messages';

interface PlanLimitNoticeProps {
  error: Error;
  onNavigate?: () => void;
}

export function isPlanError(error: Error): boolean {
  return (
    error instanceof ApiError &&
    (error.code === 'PLAN_LIMIT_EXCEEDED' || error.code === 'SUBSCRIPTION_INACTIVE')
  );
}

/** A form error that also points to the plans when the plan is what stopped it. */
export function PlanLimitNotice({ error, onNavigate }: PlanLimitNoticeProps) {
  return (
    <div role="alert" className="mb-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">
      {getErrorMessage(error)}
      {isPlanError(error) && (
        <>
          {' '}
          <Link href="/billing" onClick={onNavigate} className="font-semibold underline underline-offset-2">
            See plans
          </Link>
        </>
      )}
    </div>
  );
}
