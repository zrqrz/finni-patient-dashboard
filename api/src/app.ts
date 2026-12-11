import express from 'express';
import type { PrismaClient } from '@prisma/client';
import { errorHandler } from './middleware/errorHandler.js';
import { requireProvider } from './middleware/provider.js';
import { patientsRouter } from './routes/patients.js';

export function createApp(prisma: PrismaClient) {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'healthy' });
  });

  app.use('/api/patients', requireProvider(prisma), patientsRouter(prisma));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No such endpoint' } });
  });

  app.use(errorHandler);

  return app;
}
