// Dev/demo only: wipes all data. Never run against a database with real patient data.

import 'dotenv/config';
import { faker } from '@faker-js/faker';
import { PrismaClient, type PatientStatus } from '@prisma/client';
import { PatientInput, US_STATES } from '@finni/shared';
import { toDbDate } from '../src/lib/serialize.js';

const prisma = new PrismaClient();

// Fixed ids so the web app's stubbed login can point at the demo provider.
const DEMO_PROVIDER_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_PROVIDER_ID = '00000000-0000-4000-8000-000000000002';

faker.seed(42); // same fake data on every run
faker.setDefaultRefDate(new Date('2026-12-01T00:00:00Z')); // fixed "today" so DOBs don't drift day to day

const STATUS_WEIGHTS: [PatientStatus, number][] = [
  ['INQUIRY', 6],
  ['ONBOARDING', 5],
  ['ACTIVE', 11],
  ['CHURNED', 3],
];
const pickStatus = () =>
  faker.helpers.weightedArrayElement(STATUS_WEIGHTS.map(([value, weight]) => ({ value, weight })));

function fakePatient() {
  // Most autism-care patients are children; include some adults too.
  const age = faker.helpers.weightedArrayElement([
    { value: faker.number.int({ min: 2, max: 12 }), weight: 7 },
    { value: faker.number.int({ min: 13, max: 21 }), weight: 2 },
    { value: faker.number.int({ min: 22, max: 45 }), weight: 1 },
  ]);
  const dob = faker.date.birthdate({ mode: 'age', min: age, max: age });
  return {
    firstName: faker.person.firstName(),
    middleName: faker.datatype.boolean(0.4) ? faker.person.middleName() : null,
    lastName: faker.person.lastName(),
    dateOfBirth: dob.toISOString().slice(0, 10),
    status: pickStatus(),
    addressLine1: faker.location.streetAddress(),
    addressLine2: faker.datatype.boolean(0.2) ? faker.location.secondaryAddress() : null,
    city: faker.location.city(),
    state: faker.helpers.arrayElement(US_STATES),
    postalCode: faker.location.zipCode('#####'),
  };
}

async function main() {
  await prisma.patientStatusChange.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.provider.deleteMany();

  await prisma.provider.createMany({
    data: [
      { id: DEMO_PROVIDER_ID, name: 'Bright Steps ABA' },
      { id: OTHER_PROVIDER_ID, name: 'Other Practice (should never be visible)' },
    ],
  });

  for (const [providerId, n] of [
    [DEMO_PROVIDER_ID, 25],
    [OTHER_PROVIDER_ID, 5],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const input = PatientInput.parse(fakePatient());
      await prisma.$transaction(async (tx) => {
        const created = await tx.patient.create({
          data: { ...input, dateOfBirth: toDbDate(input.dateOfBirth), providerId },
        });
        await tx.patientStatusChange.create({
          data: { patientId: created.id, fromStatus: null, toStatus: created.status },
        });
      });
    }
  }
  console.log('Seeded 2 providers and 30 patients.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
