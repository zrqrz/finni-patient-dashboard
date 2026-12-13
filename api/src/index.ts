import 'dotenv/config';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';

const port = Number(process.env.PORT ?? 3001);
const app = createApp(prisma);
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(fileURLToPath(new URL('../../web/dist', import.meta.url))));
}
app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
