import { Router } from 'express';
import { Prisma, type PrismaClient } from '@prisma/client';
import {
  PatientInput,
  PatientUpdate,
  PatientListQuery,
  PATIENT_STATUSES,
  type PatientListResponse,
  type StatusCounts,
} from '@finni/shared';
import { toDbDate, toPatient } from '../lib/serialize.js';
import { notFound } from '../lib/errors.js';
import { z } from 'zod';

const IdParam = z.object({ id: z.string().uuid() });

export function patientsRouter(prisma: PrismaClient) {
  const router = Router();

  /** Load a patient only if it belongs to this provider; 404 otherwise (don't leak existence). */
  async function findOwned(providerId: string, id: string) {
    const patient = await prisma.patient.findFirst({ where: { id, providerId } });
    if (!patient) throw notFound('Patient');
    return patient;
  }

  // GET /api/patients?q=&status=&sort=&order=&page=&pageSize=
  router.get('/', async (req, res) => {
    const query = PatientListQuery.parse(req.query);
    const where: Prisma.PatientWhereInput = { providerId: req.providerId };
    if (query.status) where.status = query.status;
    if (query.q) {
      // Every word must match some part of the name: "ana gar" finds Ana Garcia.
      const terms = query.q.split(/\s+/).filter(Boolean);
      where.AND = terms.map((t) => ({
        OR: [
          { firstName: { contains: t, mode: 'insensitive' } },
          { middleName: { contains: t, mode: 'insensitive' } },
          { lastName: { contains: t, mode: 'insensitive' } },
        ],
      }));
    }
    const orderBy: Prisma.PatientOrderByWithRelationInput[] = [{ [query.sort]: query.order }];
    if (query.sort === 'lastName') orderBy.push({ firstName: query.order });
    orderBy.push({ id: 'asc' }); // stable order across pages

    const [rows, total] = await prisma.$transaction([
      prisma.patient.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.patient.count({ where }),
    ]);
    const body: PatientListResponse = {
      items: rows.map(toPatient),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
    res.json(body);
  });

  // GET /api/patients/stats -> { INQUIRY: n, ONBOARDING: n, ... }
  router.get('/stats', async (req, res) => {
    const groups = await prisma.patient.groupBy({
      by: ['status'],
      where: { providerId: req.providerId },
      _count: { _all: true },
    });
    const counts = Object.fromEntries(PATIENT_STATUSES.map((s) => [s, 0])) as StatusCounts;
    for (const g of groups) counts[g.status] = g._count._all;
    res.json(counts);
  });

  router.get('/:id', async (req, res) => {
    const { id } = IdParam.parse(req.params);
    res.json(toPatient(await findOwned(req.providerId, id)));
  });

  router.post('/', async (req, res) => {
    const input = PatientInput.parse(req.body);
    const patient = await prisma.$transaction(async (tx) => {
      const created = await tx.patient.create({
        data: { ...input, dateOfBirth: toDbDate(input.dateOfBirth), providerId: req.providerId },
      });
      await tx.patientStatusChange.create({
        data: { patientId: created.id, fromStatus: null, toStatus: created.status },
      });
      return created;
    });
    res.status(201).json(toPatient(patient));
  });

  router.patch('/:id', async (req, res) => {
    const { id } = IdParam.parse(req.params);
    const input = PatientUpdate.parse(req.body);
    const existing = await findOwned(req.providerId, id);
    const { dateOfBirth, ...rest } = input;

    const patient = await prisma.$transaction(async (tx) => {
      const updated = await tx.patient.update({
        where: { id },
        data: { ...rest, ...(dateOfBirth ? { dateOfBirth: toDbDate(dateOfBirth) } : {}) },
      });
      if (input.status && input.status !== existing.status) {
        await tx.patientStatusChange.create({
          data: { patientId: id, fromStatus: existing.status, toStatus: input.status },
        });
      }
      return updated;
    });
    res.json(toPatient(patient));
  });

  return router;
}
