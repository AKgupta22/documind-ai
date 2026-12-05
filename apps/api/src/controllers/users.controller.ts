import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '../generated/prisma/client';
import { getAuthPayload } from '../middlewares/auth.middleware';
import { getPutPresignedUrlForProfile } from '../services/s3.service';
import { validateWithSchema } from '../services/validation.service';

const CONTENT_TYPE_PATTERN =
  /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i;

const profilePictureUploadSchema = z.object({
  fileName: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : ''),
    z.string().min(1, 'File name is required.'),
  ),
  contentType: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : ''),
    z
      .string()
      .min(1, 'Content type is required.')
      .regex(CONTENT_TYPE_PATTERN, 'Enter a valid content type.'),
  ),
});

export function createGetProfilePreSignedURLController(): RequestHandler {
  return async (request, response) => {
    const input =
      request.method === 'GET' ? request.query : (request.body ?? {});
    const validation = validateWithSchema(
      profilePictureUploadSchema,
      input,
    );

    if (!validation.ok) {
      response.status(400).json({
        error: 'Validation failed',
        fieldErrors: validation.fieldErrors,
      });
      return;
    }

    const { preSignedURL, fileKey } = await getPutPresignedUrlForProfile(
      validation.data.fileName,
      validation.data.contentType,
    );

    response.status(200).json({ preSignedURL, fileKey });
  };
}

const updateProfilePictureSchema = z.object({
  fileKey: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : ''),
    z.string().min(1, 'File key is required.'),
  ),
});

export function createUpdateProfilePictureController(
  prisma: PrismaClient,
): RequestHandler {
  return async (request, response) => {
    const payload = getAuthPayload(request);
    const validation = validateWithSchema(
      updateProfilePictureSchema,
      request.body ?? {},
    );

    if (!validation.ok) {
      response.status(400).json({
        error: 'Validation failed',
        fieldErrors: validation.fieldErrors,
      });
      return;
    }

    const { fileKey } = validation.data;
    const result = await prisma.user.updateMany({
      where: { id: payload.sub },
      data: { profilePictureId: fileKey },
    });

    if (result.count === 0) {
      response.status(404).json({ error: 'User not found.' });
      return;
    }

    response.status(200).json({ profilePictureId: fileKey });
  };
}
