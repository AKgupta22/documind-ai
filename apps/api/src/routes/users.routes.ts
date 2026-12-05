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
  const getProfilePreSignedUrl = createGetProfilePreSignedURLController();
  const updateProfilePicture =
    createUpdateProfilePictureController(prisma);

  router.get('/getPresignedProfileURL', requireAuth, getProfilePreSignedUrl);
  router.post('/getPresignedProfileURL', requireAuth, getProfilePreSignedUrl);
  router.post(
    '/updateProfilePictureId',
    requireAuth,
    updateProfilePicture,
  );
  router.post('/updateProfilePicureID', requireAuth, updateProfilePicture);

  return router;
}
