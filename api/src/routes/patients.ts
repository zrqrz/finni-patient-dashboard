import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { PatientInput } from '@finni/shared';
import { toDbDate, toPatient } from '../lib/serialize.js';

export function patientsRouter(prisma: PrismaClient) {
  const router = Router();

  router.post('/', async (req, res) => {
    const input = PatientInput.parse(req.body);
    const patient = await prisma.patient.create({
      data: {
        ...input,
        dateOfBirth: toDbDate(input.dateOfBirth),
        providerId: req.providerId,
      },
    });
    res.status(201).json(toPatient(patient));
  });

  return router;
}
