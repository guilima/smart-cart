export interface AuthenticatedPrincipal {
  readonly userId: string;
}

export interface IAuthenticator {
  authenticate(
    headers: Headers
  ): Promise<AuthenticatedPrincipal | null>;
}
