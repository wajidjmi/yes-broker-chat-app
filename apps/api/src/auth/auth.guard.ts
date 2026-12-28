import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import type { AccessTokenClaims, TokenService } from '@yes-broker/auth';
import { isActiveUser, type Database } from '@yes-broker/db';
import { DB } from '../db/db.module';

export const TOKENS = Symbol('TOKENS');

type AuthedRequest = { headers: Record<string, string | undefined>; user?: AccessTokenClaims };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(TOKENS) private readonly tokens: TokenService,
    @Inject(DB) private readonly db: Database,
  ) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();
    let claims: AccessTokenClaims;
    try {
      claims = await this.tokens.verify(token);
    } catch {
      throw new UnauthorizedException();
    }
    // Account delete ho gaya to us ka purana (30 din wala) token turant bekaar
    if (!(await isActiveUser(this.db, claims.sub))) throw new UnauthorizedException();
    req.user = claims;
    return true;
  }
}

/** Logged-in user ka id + phone. Sirf AuthGuard wale routes pe. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AccessTokenClaims =>
    context.switchToHttp().getRequest<AuthedRequest>().user!,
);
