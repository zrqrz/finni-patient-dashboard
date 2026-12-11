import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.js';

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
