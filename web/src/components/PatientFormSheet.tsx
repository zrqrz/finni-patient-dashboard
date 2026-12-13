import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  PATIENT_STATUSES,
  PatientInput,
  STATUS_LABELS,
  US_STATES,
  type Patient,
  type PatientStatus,
} from '@finni/shared';
import { api, ApiRequestError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

type FieldErrors = Record<string, string[] | undefined>;

type FormValues = {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  status: PatientStatus;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
};

const EMPTY_VALUES: FormValues = {
  firstName: '',
  middleName: '',
  lastName: '',
  dateOfBirth: '',
  status: 'INQUIRY',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
};

function valuesFromPatient(patient: Patient): FormValues {
  return {
    firstName: patient.firstName,
    middleName: patient.middleName ?? '',
    lastName: patient.lastName,
    dateOfBirth: patient.dateOfBirth,
    status: patient.status,
    addressLine1: patient.addressLine1,
    addressLine2: patient.addressLine2 ?? '',
    city: patient.city,
    state: patient.state,
    postalCode: patient.postalCode,
  };
}

/** Local calendar date as YYYY-MM-DD, for the date input's max attribute. */
function todayLocal(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function firstError(errors: FieldErrors, field: string): string | undefined {
  return errors[field]?.[0];
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function PatientFormSheet({
  open,
  onOpenChange,
  patient,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient?: Patient;
}) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValues(patient ? valuesFromPatient(patient) : EMPTY_VALUES);
    setErrors({});
    setFormError(null);
  }, [open, patient]);

  const create = useMutation({
    mutationFn: api.createPatient,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['patients'] });
      void queryClient.invalidateQueries({ queryKey: ['stats'] });
      toast.success('Patient added');
      onOpenChange(false);
    },
    onError: (err) => {
      if (err instanceof ApiRequestError && err.status === 400 && err.body.fields) {
        setErrors(err.body.fields);
        setFormError(null);
        return;
      }
      setFormError(err instanceof Error ? err.message : 'Couldn’t add patient.');
    },
  });

  function setField<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = PatientInput.safeParse(values);
    if (!parsed.success) {
      setErrors(parsed.error.flatten().fieldErrors);
      setFormError(null);
      return;
    }
    setErrors({});
    setFormError(null);
    if (patient) return; // Edit lands in the next step.
    create.mutate(parsed.data);
  }

  const isEdit = Boolean(patient);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{isEdit ? 'Edit patient' : 'Add patient'}</SheetTitle>
          <SheetDescription>
            {isEdit ? 'Update this patient’s details.' : 'Record a new patient for this practice.'}
          </SheetDescription>
        </SheetHeader>

        <form className="flex flex-1 flex-col" onSubmit={onSubmit} noValidate>
          <div className="grid gap-4 px-4">
            <Field id="firstName" label="First name" error={firstError(errors, 'firstName')}>
              <Input
                id="firstName"
                value={values.firstName}
                onChange={(e) => setField('firstName', e.target.value)}
                aria-invalid={Boolean(firstError(errors, 'firstName'))}
                aria-describedby={firstError(errors, 'firstName') ? 'firstName-error' : undefined}
              />
            </Field>

            <Field id="middleName" label="Middle name" error={firstError(errors, 'middleName')}>
              <Input
                id="middleName"
                value={values.middleName}
                onChange={(e) => setField('middleName', e.target.value)}
                aria-invalid={Boolean(firstError(errors, 'middleName'))}
                aria-describedby={firstError(errors, 'middleName') ? 'middleName-error' : undefined}
              />
            </Field>

            <Field id="lastName" label="Last name" error={firstError(errors, 'lastName')}>
              <Input
                id="lastName"
                value={values.lastName}
                onChange={(e) => setField('lastName', e.target.value)}
                aria-invalid={Boolean(firstError(errors, 'lastName'))}
                aria-describedby={firstError(errors, 'lastName') ? 'lastName-error' : undefined}
              />
            </Field>

            <Field id="dateOfBirth" label="Date of birth" error={firstError(errors, 'dateOfBirth')}>
              <Input
                id="dateOfBirth"
                type="date"
                max={todayLocal()}
                value={values.dateOfBirth}
                onChange={(e) => setField('dateOfBirth', e.target.value)}
                aria-invalid={Boolean(firstError(errors, 'dateOfBirth'))}
                aria-describedby={
                  firstError(errors, 'dateOfBirth') ? 'dateOfBirth-error' : undefined
                }
              />
            </Field>

            <Field id="status" label="Status" error={firstError(errors, 'status')}>
              <Select
                value={values.status}
                onValueChange={(value) => setField('status', value as PatientStatus)}
              >
                <SelectTrigger
                  id="status"
                  className="w-full"
                  aria-invalid={Boolean(firstError(errors, 'status'))}
                  aria-describedby={firstError(errors, 'status') ? 'status-error' : undefined}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PATIENT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field
              id="addressLine1"
              label="Street address"
              error={firstError(errors, 'addressLine1')}
            >
              <Input
                id="addressLine1"
                value={values.addressLine1}
                onChange={(e) => setField('addressLine1', e.target.value)}
                aria-invalid={Boolean(firstError(errors, 'addressLine1'))}
                aria-describedby={
                  firstError(errors, 'addressLine1') ? 'addressLine1-error' : undefined
                }
              />
            </Field>

            <Field
              id="addressLine2"
              label="Address line 2"
              error={firstError(errors, 'addressLine2')}
            >
              <Input
                id="addressLine2"
                value={values.addressLine2}
                onChange={(e) => setField('addressLine2', e.target.value)}
                aria-invalid={Boolean(firstError(errors, 'addressLine2'))}
                aria-describedby={
                  firstError(errors, 'addressLine2') ? 'addressLine2-error' : undefined
                }
              />
            </Field>

            <Field id="city" label="City" error={firstError(errors, 'city')}>
              <Input
                id="city"
                value={values.city}
                onChange={(e) => setField('city', e.target.value)}
                aria-invalid={Boolean(firstError(errors, 'city'))}
                aria-describedby={firstError(errors, 'city') ? 'city-error' : undefined}
              />
            </Field>

            <Field id="state" label="State" error={firstError(errors, 'state')}>
              <Select value={values.state} onValueChange={(value) => setField('state', value)}>
                <SelectTrigger
                  id="state"
                  className="w-full"
                  aria-invalid={Boolean(firstError(errors, 'state'))}
                  aria-describedby={firstError(errors, 'state') ? 'state-error' : undefined}
                >
                  <SelectValue placeholder="Choose a state" />
                </SelectTrigger>
                <SelectContent>
                  {US_STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field id="postalCode" label="ZIP" error={firstError(errors, 'postalCode')}>
              <Input
                id="postalCode"
                value={values.postalCode}
                onChange={(e) => setField('postalCode', e.target.value)}
                aria-invalid={Boolean(firstError(errors, 'postalCode'))}
                aria-describedby={firstError(errors, 'postalCode') ? 'postalCode-error' : undefined}
              />
            </Field>

            {formError && <p className="text-sm text-destructive">{formError}</p>}
          </div>

          <SheetFooter>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Add patient'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
