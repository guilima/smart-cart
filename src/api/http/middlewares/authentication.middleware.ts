import type { MiddlewareHandler } from 'hono';

import type {
  AuthenticatedPrincipal,
  IAuthenticator,
} from '../../../shared-kernel/application/ports/IAuthenticator.js';

export interface AuthenticationVariables {
  principal: AuthenticatedPrincipal;
}

export function authenticationMiddleware(
  authenticator: IAuthenticator
): MiddlewareHandler<{ Variables: AuthenticationVariables }> {
  return async (context, next) => {
    const principal = await authenticator.authenticate(
      context.req.raw.headers
    );

    if (!principal) {
      return context.json(
        { error: 'Unauthorized' },
        401
      );
    }

    context.set('principal', principal);

    await next();
  };
}
