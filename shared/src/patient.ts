import { z } from 'zod';

export const PATIENT_STATUSES = ['INQUIRY', 'ONBOARDING', 'ACTIVE', 'CHURNED'] as const;
export const PatientStatus = z.enum(PATIENT_STATUSES);
export type PatientStatus = z.infer<typeof PatientStatus>;

export const STATUS_LABELS: Record<PatientStatus, string> = {
  INQUIRY: 'Inquiry',
  ONBOARDING: 'Onboarding',
  ACTIVE: 'Active',
  CHURNED: 'Churned',
};

// Assumption: US addresses only.
export const US_STATES = [
  'AL',
  'AK',
  'AZ',
  'AR',
  'CA',
  'CO',
  'CT',
  'DE',
  'DC',
  'FL',
  'GA',
  'HI',
  'ID',
  'IL',
  'IN',
  'IA',
  'KS',
  'KY',
  'LA',
  'ME',
  'MD',
  'MA',
  'MI',
  'MN',
  'MS',
  'MO',
  'MT',
  'NE',
  'NV',
  'NH',
  'NJ',
  'NM',
  'NY',
  'NC',
  'ND',
  'OH',
  'OK',
  'OR',
  'PA',
  'RI',
  'SC',
  'SD',
  'TN',
  'TX',
  'UT',
  'VT',
  'VA',
  'WA',
  'WV',
  'WI',
  'WY',
] as const;

const requiredText = (label: string, max = 100) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const optionalText = (max = 100) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => (s === '' ? null : s))
    .nullable()
    .optional();

/** YYYY-MM-DD, a real calendar date, not in the future, not before 1900. */
export const DateOfBirth = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((s) => {
    const date = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(s);
  }, 'Not a valid date')
  .refine(
    (s) => s <= new Date().toISOString().slice(0, 10),
    'Date of birth cannot be in the future',
  )
  .refine((s) => s >= '1900-01-01', 'Date of birth cannot be before 1900');

export const PatientInput = z.object({
  firstName: requiredText('First name'),
  middleName: optionalText(),
  lastName: requiredText('Last name'),
  dateOfBirth: DateOfBirth,
  status: PatientStatus.default('INQUIRY'),
  addressLine1: requiredText('Street address', 200),
  addressLine2: optionalText(200),
  city: requiredText('City'),
  state: z.enum(US_STATES, { errorMap: () => ({ message: 'Choose a US state' }) }),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}(-\d{4})?$/, 'ZIP must be 12345 or 12345-6789'),
});
export type PatientInput = z.input<typeof PatientInput>;

/** Shape the API returns. Dates are ISO strings; dateOfBirth is YYYY-MM-DD. */
export interface Patient {
  id: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  dateOfBirth: string;
  status: PatientStatus;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiError {
  error: { code: string; message: string; fields?: Record<string, string[]> };
}

export const PatientUpdate = PatientInput.partial();
export type PatientUpdate = z.input<typeof PatientUpdate>;

export const SORT_FIELDS = ['lastName', 'dateOfBirth', 'status', 'createdAt', 'updatedAt'] as const;

export const PatientListQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: PatientStatus.optional(),
  sort: z.enum(SORT_FIELDS).default('lastName'),
  order: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PatientListQuery = z.input<typeof PatientListQuery>;

export interface PatientListResponse {
  items: Patient[];
  page: number;
  pageSize: number;
  total: number;
}

export type StatusCounts = Record<PatientStatus, number>;
