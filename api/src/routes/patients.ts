import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { PatientInput, PatientUpdate } from '@finni/shared';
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

  // GET /api/patients
  router.get('/', async (req, res) => {
    const patients = await prisma.patient.findMany({
      where: { providerId: req.providerId },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
    });
    res.json({ items: patients.map(toPatient) });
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
