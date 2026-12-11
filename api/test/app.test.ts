import { afterAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import type { PrismaClient } from '@prisma/client';

const app = createApp(prisma);

afterAll(async () => {
  await prisma.$disconnect();
});

describe('API app', () => {
  it('GET /api/health returns 200 with { status: "healthy" }', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'healthy' });
  });

  it("GET /api/nope returns 404 with error.code 'NOT_FOUND'", async () => {
    const res = await request(app).get('/api/nope');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it("POST /api/nope with bad JSON returns 400 with error.code 'BAD_JSON'", async () => {
    const res = await request(app)
      .post('/api/nope')
      .set('Content-Type', 'application/json')
      .send('{bad');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_JSON');
  });

  it('GET /api/health returns 500 without leaking details when the DB is down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = {
      $queryRaw: vi.fn().mockRejectedValue(new Error('connection refused')),
    } as unknown as PrismaClient;

    const res = await request(createApp(broken)).get('/api/health');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
    expect(JSON.stringify(res.body)).not.toContain('connection refused');
  });
});
