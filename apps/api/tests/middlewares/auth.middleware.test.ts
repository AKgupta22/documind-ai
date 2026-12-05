import cookieParser from 'cookie-parser';
import express, { type Express, type Request } from 'express';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import type { AuthConfig } from '../../src/config/auth.ts';
import { ACCESS_TOKEN_COOKIE } from '../../src/config/auth.ts';
import {
  createRequireAuth,
  getAuthPayload,
} from '../../src/middlewares/auth.middleware.ts';
import { issueTokenPair } from '../../src/services/token.service.ts';

const auth: AuthConfig = {
  jwtSalt: 'test-jwt-salt',
  cookie: { secure: false, sameSite: 'lax' },
};

const servers: Server[] = [];

async function startApp(app: Express): Promise<string> {
  const server = app.listen(0);
  servers.push(server);
  await once(server, 'listening');
  const address = server.address();

  if (address === null || typeof address === 'string') {
    throw new Error('Expected a TCP server address');
  }

  return `http://127.0.0.1:${address.port}`;
}

describe('createRequireAuth', () => {
  afterEach(async () => {
    await Promise.all(
      servers.splice(0).map(
        (server) =>
          new Promise<void>((resolve) => {
            server.close(() => resolve());
          }),
      ),
    );
  });

  it('returns 401 when the access cookie is missing', async () => {
    const app = express();
    app.use(cookieParser());
    app.get('/protected', createRequireAuth(auth), (_request, response) => {
      response.status(200).end();
    });

    const baseUrl = await startApp(app);
    const response = await fetch(`${baseUrl}/protected`);

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: 'Not authenticated.',
    });
  });

  it('returns 401 when the cookie holds a refresh token', async () => {
    const tokens = issueTokenPair(
      { userId: 'user-1', email: 'avery@example.com' },
      auth.jwtSalt,
    );
    const app = express();
    app.use(cookieParser());
    app.get('/protected', createRequireAuth(auth), (_request, response) => {
      response.status(200).end();
    });

    const baseUrl = await startApp(app);
    const response = await fetch(`${baseUrl}/protected`, {
      headers: {
        Cookie: `${ACCESS_TOKEN_COOKIE}=${tokens.refreshToken}`,
      },
    });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: 'Not authenticated.',
    });
  });

  it('attaches the access token payload for the next handler', async () => {
    const tokens = issueTokenPair(
      { userId: 'user-1', email: 'avery@example.com' },
      auth.jwtSalt,
    );
    const app = express();
    app.use(cookieParser());
    app.get('/protected', createRequireAuth(auth), (request, response) => {
      response.status(200).json(getAuthPayload(request));
    });

    const baseUrl = await startApp(app);
    const response = await fetch(`${baseUrl}/protected`, {
      headers: {
        Cookie: `${ACCESS_TOKEN_COOKIE}=${tokens.accessToken}`,
      },
    });
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      sub: 'user-1',
      email: 'avery@example.com',
      type: 'access',
    });
  });
});

describe('getAuthPayload', () => {
  it('throws when the middleware did not attach a payload', () => {
    expect(() => getAuthPayload({} as Request)).toThrow(
      'Authentication middleware did not attach a token payload.',
    );
  });
});
