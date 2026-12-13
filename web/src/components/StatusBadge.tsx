import { STATUS_LABELS, type PatientStatus } from '@finni/shared';
import { Badge } from '@/components/ui/badge';

const STATUS_CLASS: Record<PatientStatus, string> = {
  INQUIRY: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100',
  ONBOARDING: 'bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100',
  ACTIVE: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100',
  CHURNED: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200',
};

export function StatusBadge({ status }: { status: PatientStatus }) {
  return (
    <Badge variant="secondary" className={STATUS_CLASS[status]}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}
