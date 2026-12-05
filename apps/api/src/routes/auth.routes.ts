import { Router } from 'express';
import type { AuthConfig } from '../config/auth';
import {
  createLoginController,
  createLogoutController,
  createMeController,
  createRefreshController,
  createSignupController,
} from '../controllers/auth.controller';
import type { PrismaClient } from '../generated/prisma/client';
import { createRequireAuth } from '../middlewares/auth.middleware';

export function createAuthRouter(
  prisma: PrismaClient,
  auth: AuthConfig,
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(auth);

  router.post('/signup', createSignupController(prisma));
  router.post('/login', createLoginController(prisma, auth));
  router.get('/me', requireAuth, createMeController(prisma));
  router.post('/refresh', createRefreshController(prisma, auth));
  router.post('/logout', createLogoutController(prisma, auth));

  return router;
}
