import { Router } from 'express';
import type { AuthConfig } from '../config/auth';
import {
  createGetProfilePreSignedURLController,
  createUpdateProfilePictureController,
} from '../controllers/users.controller';
import type { PrismaClient } from '../generated/prisma/client';
import { createRequireAuth } from '../middlewares/auth.middleware';

export function createUsersRouter(
  prisma: PrismaClient,
  auth: AuthConfig,
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(auth);

  router.post(
    '/getPresignedProfileURL',
    requireAuth,
    createGetProfilePreSignedURLController(),
  );
  router.post(
    '/updateProfilePicureID',
    requireAuth,
    createUpdateProfilePictureController(prisma),
  );

  return router;
}
