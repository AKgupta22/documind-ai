import type { Request, RequestHandler } from 'express';
import type { AuthConfig } from '../config/auth';
import { ACCESS_TOKEN_COOKIE } from '../config/auth';
import { readCookie } from '../services/cookie.service';
import { verifyToken, type TokenPayload } from '../services/token.service';

export function createRequireAuth(auth: AuthConfig): RequestHandler {
  return (request, response, next) => {
    const accessToken = readCookie(request, ACCESS_TOKEN_COOKIE);
    const payload =
      accessToken === undefined
        ? null
        : verifyToken(accessToken, auth.jwtSalt, 'access');

    if (payload === null) {
      response.status(401).json({ error: 'Not authenticated.' });
      return;
    }

    request.auth = payload;
    next();
  };
}

export function getAuthPayload(request: Request): TokenPayload {
  if (request.auth === undefined) {
    throw new Error(
      'Authentication middleware did not attach a token payload.',
    );
  }

  return request.auth;
}
