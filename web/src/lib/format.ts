import type { Patient } from '@finni/shared';

/** "Ada", optional middle name, then last name. */
export function fullName(p: Pick<Patient, 'firstName' | 'middleName' | 'lastName'>): string {
  return [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ');
}

/** "123 Main St, Apt 4". Omits a blank second line. */
export function streetAddress(p: Pick<Patient, 'addressLine1' | 'addressLine2'>): string {
  return [p.addressLine1, p.addressLine2].filter(Boolean).join(', ');
}

/**
 * Whole years from a YYYY-MM-DD date of birth.
 * Uses the calendar parts, not `new Date(dob)`, which parses as UTC midnight
 * and can shift the day (and age) in US timezones.
 */
export function age(dob: string, today = new Date()): number {
  const [year = 0, month = 0, day = 0] = dob.split('-').map(Number);
  let years = today.getFullYear() - year;
  const thisMonth = today.getMonth() + 1;
  const thisDay = today.getDate();
  if (thisMonth < month || (thisMonth === month && thisDay < day)) years -= 1;
  return years;
}
