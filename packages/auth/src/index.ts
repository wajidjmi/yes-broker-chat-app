import { SignJWT, jwtVerify } from 'jose';

export interface AccessTokenClaims {
  /** User id */
  sub: string;
  phone: string;
}

export const MIN_SECRET_LENGTH = 32;

export class InvalidTokenError extends Error {
  constructor() {
    super('Invalid or expired token');
  }
}

export function createTokenService(secret: string, options: { expiresIn?: string } = {}) {
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT secret kam se kam ${MIN_SECRET_LENGTH} characters ka hona chahiye`);
  }
  const key = new TextEncoder().encode(secret);
  // TODO(Phase 3): short-lived access token + refresh token
  const expiresIn = options.expiresIn ?? '30d';

  return {
    sign(claims: AccessTokenClaims): Promise<string> {
      return new SignJWT({ phone: claims.phone })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(claims.sub)
        .setIssuedAt()
        .setExpirationTime(expiresIn)
        .sign(key);
    },

    async verify(token: string): Promise<AccessTokenClaims> {
      try {
        const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
        if (!payload.sub || typeof payload.phone !== 'string') throw new InvalidTokenError();
        return { sub: payload.sub, phone: payload.phone };
      } catch {
        throw new InvalidTokenError();
      }
    },
  };
}

export type TokenService = ReturnType<typeof createTokenService>;

export * from './rate-limit';
