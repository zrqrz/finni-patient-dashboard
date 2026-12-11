import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/errors.js';
import type { PrismaClient } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      providerId: string;
    }
  }
}

/**
 * Auth stub. In production the provider would come from a verified session or
 * token (e.g. Firebase Auth); here the client sends X-Provider-Id.
 * The key point is that every handler reads req.providerId and never trusts an id
 * from the body.
 */
export function requireProvider(prisma: PrismaClient) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    // Check if the header is a valid UUID
    const parsed = z.string().uuid().safeParse(req.header('x-provider-id'));
    if (!parsed.success) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Invalid or unknown provider');
    }
    // Stub: check the provider exists. Real auth would verify a token here.
    const provider = await prisma.provider.findUnique({
      where: {
        id: parsed.data,
      },
    });
    if (!provider) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Invalid or unknown provider');
    }
    req.providerId = parsed.data;
    next();
  };
}
