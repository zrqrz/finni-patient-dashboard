import { useQuery } from '@tanstack/react-query';
import { PATIENT_STATUSES, STATUS_LABELS } from '@finni/shared';
import { api } from '@/api/client';

// Skeleton page: proves web -> API -> DB works end to end.
// Next step: shadcn/ui table, filters, add/edit drawer.
export function PatientsPage() {
  const stats = useQuery({ queryKey: ['stats'], queryFn: api.getStats });

  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-semibold">Patients</h1>

      <div className="mt-4 flex gap-3">
        {PATIENT_STATUSES.map((s) => (
          <div key={s} className="rounded-lg border px-4 py-2 text-sm">
            {STATUS_LABELS[s]} <span className="font-semibold">{stats.data?.[s] ?? '–'}</span>
          </div>
        ))}
      </div>
      {stats.isError && <p className="mt-2 text-sm text-red-600">Couldn’t load counts.</p>}
    </main>
  );
}
