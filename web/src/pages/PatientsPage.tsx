import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PATIENT_STATUSES, STATUS_LABELS, type PatientListQuery } from '@finni/shared';
import { api } from '@/api/client';
import { PatientTable } from '@/components/PatientTable';

// Fetches the first page of patients; the table only renders.
// Next step: search, filters, add/edit drawer.
export function PatientsPage() {
  const stats = useQuery({ queryKey: ['stats'], queryFn: api.getStats });
  const [params] = useState<PatientListQuery>({ page: 1, pageSize: 20 });
  const patients = useQuery({
    queryKey: ['patients', params],
    queryFn: () => api.listPatients(params),
  });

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

      <div className="mt-6 rounded-lg border">
        <PatientTable
          patients={patients.data?.items}
          isLoading={patients.isLoading}
          isError={patients.isError}
          onRetry={() => {
            void patients.refetch();
          }}
        />
      </div>
    </main>
  );
}
