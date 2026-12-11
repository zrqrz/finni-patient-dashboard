import 'dotenv/config';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';

const port = Number(process.env.PORT ?? 3001);
createApp(prisma).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
