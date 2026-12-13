import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  PATIENT_STATUSES,
  SORT_FIELDS,
  STATUS_LABELS,
  type Patient,
  type PatientListQuery,
  type PatientStatus,
} from '@finni/shared';
import { api } from '@/api/client';
import { PatientFormSheet } from '@/components/PatientFormSheet';
import { PatientTable } from '@/components/PatientTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

const SORT_OPTION_LABELS: Record<(typeof SORT_FIELDS)[number], { asc: string; desc: string }> = {
  lastName: { asc: 'Last name (A–Z)', desc: 'Last name (Z–A)' },
  dateOfBirth: { asc: 'Date of birth (oldest)', desc: 'Date of birth (newest)' },
  status: { asc: 'Status (Inquiry → Churned)', desc: 'Status (Churned → Inquiry)' },
  createdAt: { asc: 'Created (oldest)', desc: 'Created (newest)' },
  updatedAt: { asc: 'Updated (oldest)', desc: 'Updated (newest)' },
};

const SORT_OPTIONS = SORT_FIELDS.flatMap((field) => [
  { value: `${field}:asc`, label: SORT_OPTION_LABELS[field].asc },
  { value: `${field}:desc`, label: SORT_OPTION_LABELS[field].desc },
]);

function isSortField(value: string): value is (typeof SORT_FIELDS)[number] {
  return (SORT_FIELDS as readonly string[]).includes(value);
}

export function PatientsPage() {
  const stats = useQuery({ queryKey: ['stats'], queryFn: api.getStats });
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [params, setParams] = useState<PatientListQuery>({ page: 1, pageSize: PAGE_SIZE });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);

  useEffect(() => {
    const q = debouncedSearch.trim() || undefined;
    setParams((prev) => {
      if ((prev.q ?? undefined) === q) return prev;
      return { ...prev, q, page: 1 };
    });
  }, [debouncedSearch]);

  const patients = useQuery({
    queryKey: ['patients', params],
    queryFn: () => api.listPatients(params),
    placeholderData: keepPreviousData,
  });

  const hasFilters = Boolean(params.q || params.status);
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? PAGE_SIZE;
  const total = patients.data?.total ?? 0;
  const shownPage = patients.data?.page ?? page;
  const shownSize = patients.data?.pageSize ?? pageSize;
  const shownCount = patients.data?.items.length ?? 0;
  const from = total === 0 ? 0 : (shownPage - 1) * shownSize + 1;
  const to = total === 0 ? 0 : (shownPage - 1) * shownSize + shownCount;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const sort = params.sort ?? 'lastName';
  const order = params.order ?? 'asc';

  function toggleStatus(status: PatientStatus) {
    setParams((prev) => ({
      ...prev,
      status: prev.status === status ? undefined : status,
      page: 1,
    }));
  }

  function clearFilters() {
    setSearch('');
    setParams((prev) => ({ ...prev, q: undefined, status: undefined, page: 1 }));
  }

  function openAdd() {
    setEditing(null);
    setSheetOpen(true);
  }

  function setSort(value: string) {
    const [field, nextOrder] = value.split(':');
    if (!field || !isSortField(field) || (nextOrder !== 'asc' && nextOrder !== 'desc')) return;
    setParams((prev) => ({ ...prev, sort: field, order: nextOrder, page: 1 }));
  }

  return (
    <main className="mx-auto max-w-5xl p-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Patients</h1>
        <Button type="button" onClick={openAdd}>
          Add patient
        </Button>
      </div>
      <PatientFormSheet open={sheetOpen} onOpenChange={setSheetOpen} patient={editing} />

      <div className="mt-4 flex flex-wrap gap-3" role="group" aria-label="Filter by status">
        {PATIENT_STATUSES.map((s) => {
          const pressed = params.status === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={pressed}
              onClick={() => toggleStatus(s)}
              className={cn(
                'rounded-lg border px-4 py-2 text-sm transition-colors',
                pressed ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted',
              )}
            >
              {STATUS_LABELS[s]} <span className="font-semibold">{stats.data?.[s] ?? '–'}</span>
            </button>
          );
        })}
      </div>
      {stats.isError && <p className="mt-2 text-sm text-red-600">Couldn’t load counts.</p>}

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name"
          aria-label="Search patients"
          maxLength={100}
          className="sm:max-w-xs"
        />
        <Select value={`${sort}:${order}`} onValueChange={setSort}>
          <SelectTrigger aria-label="Sort patients" className="w-full sm:w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className={cn('mt-6 rounded-lg border', patients.isPlaceholderData && 'opacity-60')}>
        <PatientTable
          patients={patients.data?.items}
          isLoading={patients.isLoading}
          isError={patients.isError}
          onRetry={() => {
            void patients.refetch();
          }}
          emptyMessage={hasFilters ? 'No matching patients' : 'No patients yet'}
          emptyAction={
            hasFilters
              ? { label: 'Clear filters', onClick: clearFilters }
              : { label: 'Add your first patient', onClick: openAdd }
          }
          onEdit={(patient) => {
            setEditing(patient);
            setSheetOpen(true);
          }}
        />
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {from}–{to} of {total}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1 || patients.isPlaceholderData}
            onClick={() => setParams((prev) => ({ ...prev, page: (prev.page ?? 1) - 1 }))}
          >
            Prev
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= lastPage || total === 0 || patients.isPlaceholderData}
            onClick={() => setParams((prev) => ({ ...prev, page: (prev.page ?? 1) + 1 }))}
          >
            Next
          </Button>
        </div>
      </div>
    </main>
  );
}
