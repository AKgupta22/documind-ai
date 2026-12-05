import type { Express } from 'express';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getPutPresignedUrlForProfileMock } = vi.hoisted(() => ({
  getPutPresignedUrlForProfileMock: vi.fn(),
}));

vi.mock('../../src/services/s3.service', () => ({
  getPutPresignedUrlForProfile: getPutPresignedUrlForProfileMock,
}));

import { createApp } from '../../src/app.ts';
import type { AppDependencies } from '../../src/app.ts';
import type { AuthConfig } from '../../src/config/auth.ts';
import { ACCESS_TOKEN_COOKIE } from '../../src/config/auth.ts';
import { issueTokenPair } from '../../src/services/token.service.ts';

type PrismaStub = AppDependencies['prisma'];

const auth: AuthConfig = {
  jwtSalt: 'test-jwt-salt',
  cookie: { secure: false, sameSite: 'lax' },
};

const servers: Server[] = [];

async function startApp(prisma: PrismaStub): Promise<string> {
  const app: Express = createApp({
    prisma,
    webOrigins: ['http://localhost:3000'],
    auth,
  });
  const server = app.listen(0);
  servers.push(server);
  await once(server, 'listening');
  const address = server.address();

  if (address === null || typeof address === 'string') {
    throw new Error('Expected a TCP server address');
  }

  return `http://127.0.0.1:${address.port}`;
}

function prismaStub(options: { updateCount?: number } = {}) {
  const updateMany = vi.fn(async () => ({
    count: options.updateCount ?? 1,
  }));
  const prisma = {
    user: { updateMany },
  } as unknown as PrismaStub;

  return { prisma, updateMany };
}

function accessCookie(): string {
  const tokens = issueTokenPair(
    { userId: 'user-1', email: 'avery@example.com' },
    auth.jwtSalt,
  );

  return `${ACCESS_TOKEN_COOKIE}=${tokens.accessToken}`;
}

function postJson(baseUrl: string, path: string, body: unknown): Promise<Response> {
  return fetch(`${baseUrl}/api/v1/users${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: accessCookie(),
    },
    body: JSON.stringify(body),
  });
}

describe('users routes', () => {
  beforeEach(() => {
    getPutPresignedUrlForProfileMock.mockResolvedValue({
      preSignedURL: 'https://signed.example/upload',
      fileKey: 'images/profile-pictures/avatar.png_123',
    });
  });

  afterEach(async () => {
    await Promise.all(
      servers.splice(0).map(
        (server) =>
          new Promise<void>((resolve) => {
            server.close(() => resolve());
          }),
      ),
    );
    vi.restoreAllMocks();
  });

  describe('POST /getPresignedProfileURL', () => {
    it('returns a presigned upload URL for the profile picture', async () => {
      const { prisma } = prismaStub();
      const baseUrl = await startApp(prisma);

      const response = await postJson(baseUrl, '/getPresignedProfileURL', {
        fileName: 'avatar.png',
        contentType: 'image/png',
      });

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        preSignedURL: 'https://signed.example/upload',
        fileKey: 'images/profile-pictures/avatar.png_123',
      });
      expect(getPutPresignedUrlForProfileMock).toHaveBeenCalledWith(
        'avatar.png',
        'image/png',
      );
    });

    it('returns field errors when the file name is missing', async () => {
      const { prisma } = prismaStub();
      const baseUrl = await startApp(prisma);

      const response = await postJson(baseUrl, '/getPresignedProfileURL', {
        contentType: 'image/png',
      });
      const body = (await response.json()) as {
        error: string;
        fieldErrors: Record<string, string>;
      };

      expect(response.status).toBe(400);
      expect(body.error).toBe('Validation failed');
      expect(body.fieldErrors['fileName']).toBe('File name is required.');
      expect(getPutPresignedUrlForProfileMock).not.toHaveBeenCalled();
    });

    it('returns field errors when the content type is invalid', async () => {
      const { prisma } = prismaStub();
      const baseUrl = await startApp(prisma);

      const response = await postJson(baseUrl, '/getPresignedProfileURL', {
        fileName: 'avatar.png',
        contentType: 'not-a-content-type',
      });
      const body = (await response.json()) as {
        error: string;
        fieldErrors: Record<string, string>;
      };

      expect(response.status).toBe(400);
      expect(body.fieldErrors['contentType']).toBe(
        'Enter a valid content type.',
      );
      expect(getPutPresignedUrlForProfileMock).not.toHaveBeenCalled();
    });
  });

  it('accepts query parameters on GET', async () => {
    const { prisma } = prismaStub();
    const baseUrl = await startApp(prisma);

    const response = await fetch(
      `${baseUrl}/api/v1/users/getPresignedProfileURL?fileName=avatar.png&contentType=image%2Fpng`,
      { headers: { Cookie: accessCookie() } },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      preSignedURL: 'https://signed.example/upload',
      fileKey: 'images/profile-pictures/avatar.png_123',
    });
    expect(getPutPresignedUrlForProfileMock).toHaveBeenCalledWith(
      'avatar.png',
      'image/png',
    );
  });

  describe('POST /updateProfilePictureId', () => {
    it('updates the current user profile picture id', async () => {
      const { prisma, updateMany } = prismaStub();
      const baseUrl = await startApp(prisma);
      const fileKey = 'images/profile-pictures/avatar.png_123';

      const response = await postJson(baseUrl, '/updateProfilePictureId', {
        fileKey,
      });

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        profilePictureId: fileKey,
      });
      expect(updateMany).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { profilePictureId: fileKey },
      });
    });

    it('returns a field error when the file key is missing', async () => {
      const { prisma, updateMany } = prismaStub();
      const baseUrl = await startApp(prisma);

      const response = await postJson(baseUrl, '/updateProfilePictureId', {});
      const body = (await response.json()) as {
        error: string;
        fieldErrors: Record<string, string>;
      };

      expect(response.status).toBe(400);
      expect(body.error).toBe('Validation failed');
      expect(body.fieldErrors['fileKey']).toBe('File key is required.');
      expect(updateMany).not.toHaveBeenCalled();
    });

    it('returns 404 when the user no longer exists', async () => {
      const { prisma } = prismaStub({ updateCount: 0 });
      const baseUrl = await startApp(prisma);

      const response = await postJson(baseUrl, '/updateProfilePictureId', {
        fileKey: 'images/profile-pictures/avatar.png_123',
      });

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        error: 'User not found.',
      });
    });
  });

  it('requires an access token', async () => {
    const { prisma } = prismaStub();
    const baseUrl = await startApp(prisma);

    const response = await fetch(
      `${baseUrl}/api/v1/users/getPresignedProfileURL`,
      { method: 'POST' },
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: 'Not authenticated.',
    });
  });
});
