import {
  USERS_PROFILE_PICTURE_PATH,
  USERS_PROFILE_PRESIGNED_URL_PATH,
} from '@documind/shared';
import type { AuthUser } from '@/lib/auth/types';
import { getCurrentUser } from '@/services/auth.service';
import { apiClient, toApiError } from '@/utils/api-client';

export const MAX_PROFILE_PICTURE_BYTES = 5 * 1024 * 1024;

export const PROFILE_PICTURE_ACCEPT = 'image/jpeg,image/png,image/webp';

const PROFILE_PICTURE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export type ProfilePictureValidation =
  | { ok: true }
  | { ok: false; error: string };

export type UploadProfilePictureResult =
  | { ok: true; user: AuthUser }
  | { ok: false; error: string };

interface PresignedUpload {
  preSignedURL: string;
  fileKey: string;
}

export function validateProfilePicture(
  file: File,
): ProfilePictureValidation {
  if (!PROFILE_PICTURE_TYPES.has(file.type)) {
    return { ok: false, error: 'Choose a JPG, PNG, or WebP image.' };
  }

  if (file.size === 0) {
    return { ok: false, error: 'The selected image is empty.' };
  }

  if (file.size > MAX_PROFILE_PICTURE_BYTES) {
    return { ok: false, error: 'Image must be 5 MB or smaller.' };
  }

  return { ok: true };
}

export async function uploadProfilePicture(
  file: File,
): Promise<UploadProfilePictureResult> {
  const validation = validateProfilePicture(file);

  if (!validation.ok) {
    return validation;
  }

  try {
    const { data } = await apiClient.post<PresignedUpload>(
      USERS_PROFILE_PRESIGNED_URL_PATH,
      { fileName: file.name, contentType: file.type },
    );

    const uploadResponse = await fetch(data.preSignedURL, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    });

    if (!uploadResponse.ok) {
      return {
        ok: false,
        error: 'Could not upload the image. Please try again.',
      };
    }

    await apiClient.post(USERS_PROFILE_PICTURE_PATH, {
      fileKey: data.fileKey,
    });

    const user = await getCurrentUser();

    if (user === null) {
      return { ok: false, error: 'Your session expired. Sign in again.' };
    }

    return { ok: true, user };
  } catch (error: unknown) {
    return { ok: false, error: toApiError(error).message };
  }
}
