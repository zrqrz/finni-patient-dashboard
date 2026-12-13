import type {
  ApiError,
  Patient,
  PatientInput,
  PatientListQuery,
  PatientListResponse,
  PatientUpdate,
  StatusCounts,
} from '@finni/shared';

const PROVIDER_ID = import.meta.env.VITE_PROVIDER_ID as string;

/** Thrown for non-2xx responses; carries field errors for forms. */
export class ApiRequestError extends Error {
  constructor(
    public status: number,
    public body: ApiError['error'],
  ) {
    super(body.message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'X-Provider-Id': PROVIDER_ID, ...init?.headers },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiRequestError(
      res.status,
      (body as ApiError | null)?.error ?? { code: 'UNKNOWN', message: res.statusText },
    );
  }
  return body as T;
}

const toQueryString = (q: PatientListQuery) => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') params.set(k, String(v));
  return params.toString();
};

export const api = {
  listPatients: (q: PatientListQuery) =>
    request<PatientListResponse>(`/patients?${toQueryString(q)}`),
  getStats: () => request<StatusCounts>('/patients/stats'),
  getPatient: (id: string) => request<Patient>(`/patients/${id}`),
  createPatient: (input: PatientInput) =>
    request<Patient>('/patients', { method: 'POST', body: JSON.stringify(input) }),
  updatePatient: (id: string, input: PatientUpdate) =>
    request<Patient>(`/patients/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
};
