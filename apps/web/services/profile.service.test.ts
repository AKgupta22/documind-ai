import {
  USERS_PROFILE_PICTURE_PATH,
  USERS_PROFILE_PRESIGNED_URL_PATH,
} from '@documind/shared';
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getCurrentUserMock } = vi.hoisted(() => ({
  getCurrentUserMock: vi.fn(),
}));

vi.mock('@/services/auth.service', () => ({
  getCurrentUser: getCurrentUserMock,
}));

import {
  MAX_PROFILE_PICTURE_BYTES,
  uploadProfilePicture,
  validateProfilePicture,
} from '@/services/profile.service';
import { apiClient } from '@/utils/api-client';

const originalAdapter = apiClient.defaults.adapter;

function response(
  config: InternalAxiosRequestConfig,
  data: unknown,
  status = 200,
): AxiosResponse {
  return { data, status, statusText: '', headers: {}, config };
}

function imageFile(
  options: { type?: string; size?: number; name?: string } = {},
): File {
  const file = new File([new Uint8Array([1, 2, 3])], options.name ?? 'avatar.png', {
    type: options.type ?? 'image/png',
  });

  if (options.size !== undefined) {
    Object.defineProperty(file, 'size', { value: options.size });
  }

  return file;
}

describe('validateProfilePicture', () => {
  it('accepts a supported image within the size limit', () => {
    expect(validateProfilePicture(imageFile())).toEqual({ ok: true });
  });

  it('rejects unsupported file types', () => {
    expect(
      validateProfilePicture(imageFile({ type: 'image/gif' })),
    ).toEqual({
      ok: false,
      error: 'Choose a JPG, PNG, or WebP image.',
    });
  });

  it('rejects empty files', () => {
    expect(validateProfilePicture(imageFile({ size: 0 }))).toEqual({
      ok: false,
      error: 'The selected image is empty.',
    });
  });

  it('rejects images larger than 5 MB', () => {
    expect(
      validateProfilePicture(
        imageFile({ size: MAX_PROFILE_PICTURE_BYTES + 1 }),
      ),
    ).toEqual({
      ok: false,
      error: 'Image must be 5 MB or smaller.',
    });
  });
});

describe('uploadProfilePicture', () => {
  beforeEach(() => {
    getCurrentUserMock.mockResolvedValue({
      id: 'user-1',
      name: 'Avery Morgan',
      email: 'avery@example.com',
      initials: 'AM',
      profilePictureUrl: 'https://signed.example/profile.png',
    });
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('requests an upload URL, uploads the file, saves the key, and returns the user', async () => {
    const file = imageFile();
    const fileKey = 'images/profile-pictures/avatar.png_123';
    const requests: InternalAxiosRequestConfig[] = [];

    apiClient.defaults.adapter = async (config) => {
      requests.push(config);

      if (config.url === USERS_PROFILE_PRESIGNED_URL_PATH) {
        return response(config, {
          preSignedURL: 'https://s3.example/upload',
          fileKey,
        });
      }

      if (config.url === USERS_PROFILE_PICTURE_PATH) {
        return response(config, { profilePictureId: fileKey });
      }

      throw new Error(`Unexpected request: ${config.url ?? 'unknown'}`);
    };

    const fetchMock = vi.fn(async () => ({ ok: true }) as Response);
    vi.stubGlobal('fetch', fetchMock);

    const result = await uploadProfilePicture(file);

    expect(result).toEqual({
      ok: true,
      user: {
        id: 'user-1',
        name: 'Avery Morgan',
        email: 'avery@example.com',
        initials: 'AM',
        profilePictureUrl: 'https://signed.example/profile.png',
      },
    });
    expect(JSON.parse(String(requests[0]?.data))).toEqual({
      fileName: 'avatar.png',
      contentType: 'image/png',
    });
    expect(fetchMock).toHaveBeenCalledWith('https://s3.example/upload', {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      body: file,
    });
    expect(JSON.parse(String(requests[1]?.data))).toEqual({ fileKey });
    expect(getCurrentUserMock).toHaveBeenCalledOnce();
  });

  it('returns validation errors without calling the API', async () => {
    const result = await uploadProfilePicture(
      imageFile({ size: MAX_PROFILE_PICTURE_BYTES + 1 }),
    );

    expect(result).toEqual({
      ok: false,
      error: 'Image must be 5 MB or smaller.',
    });
    expect(getCurrentUserMock).not.toHaveBeenCalled();
  });

  it('returns an error when the S3 upload fails', async () => {
    apiClient.defaults.adapter = async (config) =>
      response(config, {
        preSignedURL: 'https://s3.example/upload',
        fileKey: 'images/profile-pictures/avatar.png_123',
      });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false }) as Response),
    );

    await expect(uploadProfilePicture(imageFile())).resolves.toEqual({
      ok: false,
      error: 'Could not upload the image. Please try again.',
    });
    expect(getCurrentUserMock).not.toHaveBeenCalled();
  });

  it('normalizes API failures', async () => {
    apiClient.defaults.adapter = async () => {
      throw new Error('Request failed with status 500.');
    };

    await expect(uploadProfilePicture(imageFile())).resolves.toEqual({
      ok: false,
      error: 'Request failed with status 500.',
    });
  });
});
