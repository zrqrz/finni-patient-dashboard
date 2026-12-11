import type { Patient as DbPatient } from '@prisma/client';
import type { Patient } from '@finni/shared';

/** Convert a DB row to the API shape. dateOfBirth leaves as YYYY-MM-DD; providerId stays internal. */
export function toPatient(p: DbPatient): Patient {
  return {
    id: p.id,
    firstName: p.firstName,
    middleName: p.middleName,
    lastName: p.lastName,
    dateOfBirth: p.dateOfBirth.toISOString().slice(0, 10),
    status: p.status,
    addressLine1: p.addressLine1,
    addressLine2: p.addressLine2,
    city: p.city,
    state: p.state,
    postalCode: p.postalCode,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** 'YYYY-MM-DD' -> Date at UTC midnight, which Postgres stores as that exact DATE. */
export const toDbDate = (s: string) => new Date(`${s}T00:00:00Z`);
