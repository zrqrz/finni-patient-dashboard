import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.js';
import { toPatient } from '../src/lib/serialize.js';

const prisma = new PrismaClient();
const app = createApp(prisma);
const providerA = randomUUID();
const providerB = randomUUID();

const validPatient = {
  firstName: ' Ana ',
  lastName: 'Garcia',
  dateOfBirth: '2018-04-09',
  addressLine1: '12 Main St',
  city: 'Albuquerque',
  state: 'NM',
  postalCode: '87101',
};

beforeEach(async () => {
  await prisma.$executeRaw`TRUNCATE patients, providers CASCADE`;
  await prisma.provider.createMany({
    data: [
      { id: providerA, name: 'Test A' },
      { id: providerB, name: 'Test B' },
    ],
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function createPatient(providerId: string, overrides = {}) {
  const res = await request(app)
    .post('/api/patients')
    .set('X-Provider-Id', providerId)
    .send({ ...validPatient, ...overrides });

  expect(res.status).toBe(201);
  return res.body;
}

describe('POST /api/patients', () => {
  it('returns 401 without provider header', async () => {
    const res = await request(app).post('/api/patients').send(validPatient);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 when provider does not exist', async () => {
    const res = await request(app)
      .post('/api/patients')
      .set('X-Provider-Id', randomUUID())
      .send(validPatient);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('creates a patient with trimmed name, default status, and no providerId in response', async () => {
    const res = await request(app)
      .post('/api/patients')
      .set('X-Provider-Id', providerA)
      .send(validPatient);

    expect(res.status).toBe(201);
    expect(res.body.firstName).toBe('Ana');
    expect(res.body.dateOfBirth).toBe('2018-04-09');
    expect(res.body.status).toBe('INQUIRY');
    expect(res.body).not.toHaveProperty('providerId');
  });

  it('returns 400 with fields.postalCode on invalid input', async () => {
    const res = await request(app)
      .post('/api/patients')
      .set('X-Provider-Id', providerA)
      .send({ ...validPatient, postalCode: '8710' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.postalCode).toBeDefined();
  });

  it('ignores providerId in the body and assigns the authenticated provider', async () => {
    const res = await request(app)
      .post('/api/patients')
      .set('X-Provider-Id', providerA)
      .send({ ...validPatient, providerId: providerB });

    expect(res.status).toBe(201);

    const saved = await prisma.patient.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(saved.providerId).toBe(providerA);
  });
});

describe('GET /api/patients', () => {
  it('lists only the current provider patients', async () => {
    const a1 = await createPatient(providerA, { lastName: 'Alvarez' });
    const a2 = await createPatient(providerA, { lastName: 'Baker' });
    const b1 = await createPatient(providerB, { lastName: 'Chen' });

    const res = await request(app).get('/api/patients').set('X-Provider-Id', providerA);

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items.map((p: { id: string }) => p.id)).toEqual(
      expect.arrayContaining([a1.id, a2.id]),
    );
    expect(res.body.items.map((p: { id: string }) => p.id)).not.toContain(b1.id);
  });

  it('can read own patient', async () => {
    const created = await createPatient(providerA);

    const res = await request(app)
      .get(`/api/patients/${created.id}`)
      .set('X-Provider-Id', providerA);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.id);
  });

  it("returns 404 with NOT_FOUND when reading another provider's patient", async () => {
    const bPatient = await createPatient(providerB);

    const res = await request(app)
      .get(`/api/patients/${bPatient.id}`)
      .set('X-Provider-Id', providerA);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 when id is not a UUID', async () => {
    const res = await request(app).get('/api/patients/abc').set('X-Provider-Id', providerA);

    expect(res.status).toBe(400);
  });

  it('sorts the list by lastName', async () => {
    await createPatient(providerA, { lastName: 'Zhang' });
    await createPatient(providerA, { lastName: 'Adams' });

    const res = await request(app).get('/api/patients').set('X-Provider-Id', providerA);

    expect(res.body.items.map((p: { lastName: string }) => p.lastName)).toEqual(['Adams', 'Zhang']);
  });

  it('filters by name search and status', async () => {
    await createPatient(providerA, { firstName: 'Ana', lastName: 'Garcia', status: 'ACTIVE' });
    await createPatient(providerA, { firstName: 'Ana', lastName: 'Smith', status: 'ACTIVE' });
    await createPatient(providerA, { firstName: 'Ana', lastName: 'Garcia', status: 'INQUIRY' });

    const res = await request(app)
      .get('/api/patients')
      .set('X-Provider-Id', providerA)
      .query({ q: 'ana gar', status: 'ACTIVE' });

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].lastName).toBe('Garcia');
    expect(res.body.items[0].status).toBe('ACTIVE');
  });

  it('paginates results', async () => {
    await createPatient(providerA);
    await createPatient(providerA);
    await createPatient(providerA);

    const res = await request(app)
      .get('/api/patients')
      .set('X-Provider-Id', providerA)
      .query({ pageSize: 2, page: 2 });

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.total).toBe(3);
  });

  it('rejects pageSize above the max', async () => {
    const res = await request(app)
      .get('/api/patients')
      .set('X-Provider-Id', providerA)
      .query({ pageSize: 500 });

    expect(res.status).toBe(400);
  });
});

describe('GET /api/patients/stats', () => {
  it('counts only this provider and fills missing statuses with 0', async () => {
    await createPatient(providerA, { status: 'ACTIVE' });
    await createPatient(providerA, { status: 'ACTIVE' });
    await createPatient(providerA, { status: 'INQUIRY' });
    await createPatient(providerB, { status: 'ACTIVE' });

    const res = await request(app).get('/api/patients/stats').set('X-Provider-Id', providerA);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ INQUIRY: 1, ONBOARDING: 0, ACTIVE: 2, CHURNED: 0 });
  });
});

describe('PATCH /api/patients/:id', () => {
  it('updates city only, keeps INQUIRY, and leaves a single history row', async () => {
    const created = await createPatient(providerA);

    const res = await request(app)
      .patch(`/api/patients/${created.id}`)
      .set('X-Provider-Id', providerA)
      .send({ city: 'Santa Fe' });

    expect(res.status).toBe(200);
    expect(res.body.city).toBe('Santa Fe');
    expect(res.body.status).toBe('INQUIRY');

    const rows = await prisma.patientStatusChange.findMany({
      where: { patientId: created.id },
      orderBy: { changedAt: 'desc' },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.toStatus).toBe('INQUIRY');
  });

  it('records status history newest first', async () => {
    const created = await createPatient(providerA);

    const res = await request(app)
      .patch(`/api/patients/${created.id}`)
      .set('X-Provider-Id', providerA)
      .send({ status: 'ONBOARDING' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ONBOARDING');

    const rows = await prisma.patientStatusChange.findMany({
      where: { patientId: created.id },
      orderBy: { changedAt: 'desc' },
    });
    expect(rows.map((row) => row.toStatus)).toEqual(['ONBOARDING', 'INQUIRY']);
  });

  it("returns 404 when patching another provider's patient and leaves data unchanged", async () => {
    const bPatient = await createPatient(providerB, { city: 'Denver' });

    const res = await request(app)
      .patch(`/api/patients/${bPatient.id}`)
      .set('X-Provider-Id', providerA)
      .send({ city: 'Santa Fe' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');

    const saved = await prisma.patient.findUniqueOrThrow({ where: { id: bPatient.id } });
    expect(saved.city).toBe('Denver');
    expect(saved.providerId).toBe(providerB);
  });

  it('returns 400 for invalid input', async () => {
    const created = await createPatient(providerA);

    const res = await request(app)
      .patch(`/api/patients/${created.id}`)
      .set('X-Provider-Id', providerA)
      .send({ postalCode: '8710' });

    expect(res.status).toBe(400);
  });
});
