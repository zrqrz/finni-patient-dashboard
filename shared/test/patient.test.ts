import { describe, expect, it } from 'vitest';
import { PatientInput, PatientListQuery, PatientUpdate } from '../src/';

const valid = {
  firstName: ' Sean ',
  lastName: 'Zhang',
  dateOfBirth: '2000-01-01',
  addressLine1: '12 Main St',
  city: 'Los Angeles',
  state: 'CA',
  postalCode: '90001',
};

describe('PatientInput', () => {
  it('accepts a valid patient, trims names and defaults status to INQUIRY', () => {
    const p = PatientInput.parse({
      ...valid,
      lastName: ' Zhang ',
      city: ' Los Angeles ',
      addressLine1: ' 12 Main St ',
    });
    expect(p.firstName).toBe('Sean');
    expect(p.lastName).toBe('Zhang');
    expect(p.city).toBe('Los Angeles');
    expect(p.addressLine1).toBe('12 Main St');
    expect(p.status).toBe('INQUIRY');
  });

  it('treats an empty middle name as null', () => {
    expect(PatientInput.parse({ ...valid, middleName: '  ' }).middleName).toBeNull();
  });

  it('allows omitting middle name', () => {
    const p = PatientInput.parse(valid);
    expect(p.middleName).toBeUndefined();
  });

  it('keeps a non-empty middle name', () => {
    expect(PatientInput.parse({ ...valid, middleName: ' Marie ' }).middleName).toBe('Marie');
  });

  it('accepts ZIP+4 postal codes', () => {
    expect(PatientInput.parse({ ...valid, postalCode: '90001-1234' }).postalCode).toBe(
      '90001-1234',
    );
  });

  it.each(['INQUIRY', 'ONBOARDING', 'ACTIVE', 'CHURNED'] as const)(
    'accepts explicit status %s',
    (status) => {
      expect(PatientInput.parse({ ...valid, status }).status).toBe(status);
    },
  );

  it('treats an empty address line 2 as null', () => {
    expect(PatientInput.parse({ ...valid, addressLine2: '  ' }).addressLine2).toBeNull();
  });

  it('allows omitting address line 2', () => {
    const p = PatientInput.parse(valid);
    expect(p.addressLine2).toBeUndefined();
  });

  it('keeps a non-empty address line 2', () => {
    expect(PatientInput.parse({ ...valid, addressLine2: ' Apt 4 ' }).addressLine2).toBe('Apt 4');
  });

  it.each([
    ['future date of birth', { dateOfBirth: '2999-01-01' }],
    ['impossible date (invalid)', { dateOfBirth: '2020-02-38' }],
    ['impossible date (rolls over)', { dateOfBirth: '2020-02-30' }],
    ['bad date of birth format', { dateOfBirth: '01-01-2000' }],
    ['date of birth before 1900', { dateOfBirth: '1899-12-31' }],
    ['bad ZIP', { postalCode: '8710' }],
    ['non-US state', { state: 'BC' }],
    ['blank first name', { firstName: '   ' }],
    ['blank last name', { lastName: '   ' }],
    ['blank city', { city: '   ' }],
    ['blank address line 1', { addressLine1: '   ' }],
    ['first name too long', { firstName: 'x'.repeat(101) }],
    ['last name too long', { lastName: 'x'.repeat(101) }],
    ['city too long', { city: 'x'.repeat(101) }],
    ['address line 1 too long', { addressLine1: 'x'.repeat(201) }],
    ['middle name too long', { middleName: 'x'.repeat(101) }],
    ['address line 2 too long', { addressLine2: 'x'.repeat(201) }],
    ['unknown status', { status: 'PENDING' }],
  ])('rejects %s', (_label, patch) => {
    expect(PatientInput.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});

describe('PatientUpdate', () => {
  it('accepts a partial patch and does not fill in omitted fields', () => {
    const p = PatientUpdate.parse({ city: 'New York' });
    expect(p).toEqual({ city: 'New York' });
    expect(p).not.toHaveProperty('status');
  });

  it('accepts an empty object', () => {
    expect(PatientUpdate.parse({})).toEqual({});
  });

  it('still rejects a provided field that breaks format rules', () => {
    expect(PatientUpdate.safeParse({ postalCode: '8710' }).success).toBe(false);
  });

  it('accepts a valid postalCode without other fields', () => {
    expect(PatientUpdate.parse({ postalCode: '87101' })).toEqual({ postalCode: '87101' });
  });
});

describe('PatientListQuery', () => {
  it('fills in defaults for an empty query', () => {
    const q = PatientListQuery.parse({});
    expect(q.sort).toBe('lastName');
    expect(q.page).toBe(1);
    expect(q.pageSize).toBe(20);
  });

  it('rejects pageSize above the max', () => {
    expect(PatientListQuery.safeParse({ page: '2', pageSize: '500' }).success).toBe(false);
  });
});
