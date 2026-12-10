import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import type { AccessTokenClaims, TokenService } from '@yes-broker/auth';

export const TOKENS = Symbol('TOKENS');

type AuthedRequest = { headers: Record<string, string | undefined>; user?: AccessTokenClaims };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(TOKENS) private readonly tokens: TokenService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();
    try {
      req.user = await this.tokens.verify(token);
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}

/** Logged-in user ka id + phone. Sirf AuthGuard wale routes pe. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AccessTokenClaims =>
    context.switchToHttp().getRequest<AuthedRequest>().user!,
);
