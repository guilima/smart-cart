# ADR 0012 — Authentication and Session Management Strategy

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decision:** Adopt Better Auth as the authentication framework for Smart Cart, using server-managed cookie sessions for the initial Web MVP and reserving JWT Bearer authentication with `jose` for a future Mobile client.

## 1. Context

Smart Cart requires an authentication mechanism to identify users and protect access to resources exposed through its REST API.

The backend is built with TypeScript and follows a Modular Monolith architecture based on Domain-Driven Design, Clean Architecture, explicit bounded-context boundaries, and application-layer orchestration.

The existing architecture establishes the following principles:

- Domain and Application layers must remain independent of infrastructure and delivery frameworks.
- HTTP handlers act as inbound adapters and delegate business operations to Application use cases.
- Infrastructure dependencies are assembled through explicit dependency injection in the Composition Root.
- Bounded Contexts own their business data and rules.
- Authentication and authorization must not introduce dependencies between otherwise independent business contexts.
- The authenticated user's identity must be obtained from a trusted authentication boundary, never from untrusted request data.

The initial product release will provide a Web application. A Mobile application is planned as a subsequent evolution.

The initial authentication requirements are:

- User registration using email and password.
- User login and logout.
- Secure session management.
- Persistent authentication data.
- Authenticated user identification at the HTTP boundary.
- Isolation of user-owned resources.
- Future support for Google authentication.
- A future authentication mechanism suitable for Mobile clients.

Two credential transport strategies were considered:

1. **Cookie-based sessions:** the browser automatically sends a session cookie, and the backend validates the corresponding server-managed session.
2. **JWT Bearer authentication:** clients explicitly send a signed token through the HTTP Authorization header, and the backend validates its signature and claims.

These mechanisms are not mutually exclusive. They represent different ways of presenting authentication credentials to the backend.

Better Auth was selected as the authentication framework because it provides email/password authentication, session management, database integration, and extensibility through plugins.

## 2. Decision Drivers

The primary decision drivers are:

1. **Security:** Use established authentication mechanisms and avoid implementing password handling, session management, or token cryptography manually.
2. **MVP simplicity:** Minimize implementation complexity for the initial Web application.
3. **Architectural independence:** Keep authentication framework details outside Domain and business Application logic.
4. **Session management:** Provide reliable session expiration, logout, and revocation behavior.
5. **Cross-platform evolution:** Preserve the ability to support Web and Mobile clients without changing business use cases.
6. **Maintainability:** Prefer an actively maintained authentication framework with documented integrations and extensibility.
7. **Operational cost:** Avoid mandatory per-user authentication service fees during the initial personal/MVP phase.
8. **Database integration:** Use PostgreSQL for authentication persistence while maintaining clear ownership of authentication data.
9. **Explicit security boundaries:** Separate authentication (identity verification) from authorization (permission enforcement).

## 3. Evaluation Matrix

The following matrix summarizes the qualitative assessment of the authentication approaches considered for Smart Cart.

| Evaluation criterion | Better Auth with cookie sessions | Better Auth with JWT | Managed identity provider | Custom authentication |
|---|---|---|---|---|
| Initial Web suitability | Excellent | Good | Good | Depends on implementation |
| Mobile suitability | Possible | Excellent | Excellent | Depends on implementation |
| Email/password authentication | Built in | Built in | Usually available | Must be implemented |
| Session management | Built in | Requires token lifecycle design | Provider-managed | Must be implemented |
| Token verification | Session validation | JWT verification | Provider-specific | Must be implemented |
| Revocation | Centralized session management | Requires additional strategy | Provider-managed | Must be implemented |
| Browser integration | Native cookie support | Requires token storage and renewal strategy | Provider-dependent | Must be implemented |
| Architectural control | High | High | Provider-dependent | High |
| Initial implementation complexity | Low | Medium | Low to medium | High |
| Operational responsibility | Self-hosted | Self-hosted | Partially delegated | Self-hosted |

The qualitative assessment reflects Smart Cart's requirements and the initial implementation scope. It is not a universal ranking of authentication solutions.

### 3.1. Cookie-Based Sessions

Cookie-based sessions were selected for the initial Web MVP.

The browser receives a session cookie after successful authentication. Subsequent requests automatically include the cookie, allowing the backend to identify and validate the authenticated session.

Better Auth manages the session lifecycle and supports database-backed session persistence.

Advantages:

- Native browser integration.
- Server-managed session lifecycle.
- Centralized session invalidation.
- No need to implement JWT issuance and renewal for the Web MVP.
- Reduced exposure of session credentials to client-side JavaScript when using HttpOnly cookies.
- Alignment with Better Auth's session-management model.

Security considerations:

- Cookies must use appropriate `HttpOnly`, `Secure`, and `SameSite` attributes.
- CSRF protection must be enabled and correctly configured.
- Cross-origin requests must use explicit CORS configuration.
- Credentialed requests must never rely on wildcard origins.
- Production authentication traffic must use HTTPS.

### 3.2. JWT Bearer Authentication

JWT Bearer authentication is reserved for a future Mobile client.

The intended approach is to evaluate Better Auth's JWT plugin for token issuance and `jose` for token verification.

The expected integration will use:

- Better Auth JWT plugin.
- JSON Web Key Sets (JWKS) for public signing-key distribution.
- `jose` for JWT verification.
- Bearer tokens in the HTTP Authorization header.

The backend must validate the token signature and relevant claims, including:

- Issuer (`iss`).
- Audience (`aud`).
- Expiration (`exp`).
- Accepted signing algorithms.
- Signature against the configured JWKS.

The JWT plugin and `jose` are not required for the initial Web authentication flow.

JWT adoption must include an explicit design for token expiration, renewal, secure client-side storage, logout, and revocation behavior before production use.

### 3.3. Authentication Framework

Better Auth was selected because it provides:

- Email/password authentication.
- Session creation and management.
- Database-backed authentication data.
- Extensibility through authentication plugins.
- Support for future social authentication.
- Integration with the existing TypeScript and Hono ecosystem.

Better Auth is an open-source framework hosted as part of the Smart Cart backend. It does not require a paid external identity-provider subscription.

Operational costs may still arise from backend hosting, PostgreSQL hosting, and email delivery services.

### 3.4. Considered Alternatives

**Managed identity provider**

A managed identity provider could delegate authentication infrastructure, credential management, and parts of the security lifecycle to an external service.

However, it introduces an external service dependency and potential recurring costs or usage limits.

It was not selected because Smart Cart's initial personal/MVP scope does not justify the additional provider dependency.

**Custom authentication implementation**

A custom implementation would provide full control over authentication flows and persistence.

However, it would require implementing and maintaining password handling, credential verification, session lifecycle, token management, and associated security controls.

It was rejected because it introduces unnecessary security and maintenance responsibilities.

**JWT as the initial Web authentication mechanism**

JWT Bearer authentication could provide a common credential transport for Web and Mobile clients.

However, the Web implementation would require additional decisions and mechanisms for secure token storage, renewal, expiration, and revocation.

It was not selected for the MVP because server-managed cookie sessions provide a simpler browser-oriented solution.

**Conclusion:** Better Auth with cookie-based sessions provides the best balance between security, simplicity, architectural control, and future evolution for the initial release.

## 4. Decision

Adopt **Better Auth** as the authentication framework for Smart Cart.

The authentication strategy will evolve in two stages.

### 4.1. Initial MVP — Web

The initial implementation will use:

- Better Auth for registration, login, logout, and session management.
- Email and password as the initial authentication method.
- Cookie-based sessions.
- HttpOnly cookies with appropriate production security attributes.
- PostgreSQL for authentication persistence.
- Hono 5 as the HTTP integration layer.

The Web client will authenticate using the session cookie managed by Better Auth.

The backend will validate the session before allowing access to protected resources.

### 4.2. Future Evolution — Mobile

When the Mobile client is introduced, JWT Bearer authentication will be evaluated as the preferred authentication transport.

The intended components are:

- Better Auth JWT plugin for JWT issuance.
- JWKS for public signing-key distribution.
- `jose` for token verification.
- Bearer tokens in the HTTP Authorization header.

The Mobile authentication implementation must define token renewal, secure storage, expiration, logout, and revocation policies before production use.

The future Mobile implementation must not require changes to existing business use cases.

### 4.3. Future Social Authentication

Google authentication is reserved for a future evolution.

Better Auth will remain the central authentication framework.

Social authentication must be integrated without creating a separate user identity model or bypassing the existing user ownership rules.

Account linking and duplicate-account prevention must be considered when introducing Google authentication.

## 5. Implementation Guidelines

### 5.1. Authentication Boundary

Authentication is an HTTP delivery and infrastructure concern and must remain isolated from business contexts.

The HTTP authentication boundary must:

- Validate the presented authentication credential.
- Resolve the authenticated principal.
- Make the authenticated user identity available to protected route handlers.
- Reject unauthenticated requests before invoking protected use cases.

The authentication boundary must not:

- Implement business rules.
- Access business repositories directly.
- Accept the authenticated user identity from an untrusted request body.
- Expose Better Auth session structures to business use cases.
- Couple business contexts to cookies, JWTs, or authentication framework types.

The authenticated user identity must be passed explicitly to the relevant Application use case.

### 5.2. Authentication Contract and Identity Ownership

The authentication contract must remain independent of Purchase and Catalog implementation details.

The existing `IAuthenticator` contract must be reviewed before implementation.

In particular:

- The Shared Kernel must not depend on `Purchase.UserId`.
- An authentication abstraction must not introduce a dependency from Shared Kernel to a specific bounded context.
- The authenticated principal must expose a stable user identity.
- Translation to a context-specific branded identifier must occur at an appropriate application or delivery boundary.
- Authentication contracts must not expose framework-specific session or token structures.

The final location and type ownership of the authenticated identity must preserve the dependency direction established by the context-separation architecture.

### 5.3. Better Auth Integration

Better Auth must be restricted to the authentication infrastructure and HTTP integration boundary.

The integration with Hono must use the documented Better Auth handler interface.

Authentication routes must be separated from business API routes.

The backend Composition Root must configure and assemble the authentication dependencies explicitly.

No general-purpose dependency injection container will be introduced solely to support authentication.

Authentication persistence must use PostgreSQL without introducing direct dependencies from Purchase or Catalog to Better Auth-owned tables.

The compatibility of Better Auth's database integration with the existing Kysely infrastructure must be verified before implementation. The selection of Better Auth does not authorize leaking its database adapter or persistence types into business contexts.

Authentication schema ownership and migrations must be explicit and version-controlled. Runtime schema synchronization must not replace the repository's migration strategy.

### 5.4. Session and Cookie Security

The initial implementation must:

- Use HTTPS in production.
- Set `HttpOnly` and `Secure` cookie attributes in production.
- Configure `SameSite` according to the application's deployment topology.
- Configure trusted origins explicitly.
- Enable and correctly configure CSRF protections.
- Configure CORS with explicit allowed origins when cross-origin access is required.
- Avoid exposing session identifiers to client-side application code.
- Define session expiration and logout behavior.
- Avoid logging session cookies, passwords, or authentication secrets.

If the Web frontend and API use different origins, the deployment and cookie configuration must be evaluated together.

### 5.5. Password and Email Security

Better Auth will be responsible for password handling and credential verification.

The application must not implement its own password hashing or authentication cryptography.

Email verification and password recovery policies must be defined as part of the authentication implementation.

When these flows are enabled, they must use a configured email delivery mechanism.

The email provider and its operational costs are intentionally deferred until implementation planning.

### 5.6. Authorization and User Isolation

Authentication establishes the identity of the caller. Authorization remains a separate responsibility.

Protected use cases must receive the authenticated user identity explicitly.

Every user-owned resource operation must enforce ownership using the authenticated identity.

The backend must never trust a user identifier supplied by the client as proof of ownership.

Tests must verify that one user cannot access or modify another user's resources.

### 5.7. JWT Evolution

When JWT support is introduced:

- Better Auth JWT plugin will be evaluated as the token issuer.
- `jose` will be used for token verification.
- JWKS keys must be obtained and managed according to the documented integration.
- Issuer and audience must be explicitly configured.
- Accepted signing algorithms must be restricted.
- Token expiration must be validated.
- Invalid, expired, or incorrectly signed tokens must be rejected.
- Token renewal and revocation behavior must be explicitly designed.
- Sensitive information must not be included in JWT payloads without a justified requirement.
- Mobile credentials must be stored using appropriate platform-secure storage.

Manual JWT signing or verification implementations are prohibited.

## 6. Consequences

### Positive

- A single authentication framework manages user identity across the application.
- The initial Web MVP uses a browser-native session mechanism.
- No manual password or session cryptography is required.
- Session lifecycle and revocation are centrally managed.
- Future Mobile authentication can use JWT without changing business use cases.
- JWT issuance and verification can use documented Better Auth and `jose` integrations.
- No mandatory paid external identity provider is required.
- Domain and Application layers remain independent of authentication transport details.
- Authentication and authorization responsibilities remain explicitly separated.

### Negative

- The backend becomes responsible for operating and securing authentication infrastructure.
- PostgreSQL must persist authentication-related data and sessions.
- Cookie-based authentication requires correct CSRF, CORS, and origin configuration.
- Introducing Mobile JWT authentication will require additional token lifecycle and storage policies.
- Better Auth integration and upgrades must be monitored as part of backend maintenance.
- Email verification and password recovery may introduce external email delivery costs.
- Authentication persistence must be integrated without compromising existing database ownership and migration conventions.

### Neutral

- Better Auth does not determine the application's authorization model.
- Cookie sessions and JWT Bearer authentication may coexist.
- The choice of authentication framework does not change Purchase or Catalog domain rules.
- Google authentication remains outside the initial MVP scope.
- The future Mobile authentication strategy does not require implementing JWT during the Web MVP.
- The `jose` dependency is not required for the initial Web authentication implementation and may be introduced when JWT verification is implemented.

## 7. Verification and Acceptance Criteria

The initial implementation is considered verified when:

1. Better Auth is integrated with the Hono 5 backend.
2. Users can register and authenticate using email and password.
3. Authentication sessions are persisted using PostgreSQL.
4. The Web client authenticates using secure cookie sessions.
5. Protected API routes reject unauthenticated requests.
6. The authenticated user identity is obtained from the authentication boundary, never from the request body.
7. Session expiration and logout invalidate the corresponding session.
8. Cookie, CSRF, CORS, and trusted-origin configurations follow the defined security requirements.
9. Purchase and Catalog Domain and Application layers do not import Better Auth, Hono, or `jose`.
10. The authentication contract does not introduce a dependency from Shared Kernel to Purchase.
11. Existing application, domain, BDD, and PostgreSQL integration tests continue to pass.
12. Tests verify that users cannot access resources owned by other users.

JWT Bearer authentication, Mobile support, and Google authentication are not acceptance requirements for the initial MVP.

## 8. Reconsideration Conditions

This decision should be reconsidered if:

- Better Auth no longer satisfies the project's authentication or security requirements.
- Its maintenance or compatibility with the existing TypeScript and Hono ecosystem becomes materially problematic.
- The authentication persistence strategy introduces unacceptable coupling with business-context persistence.
- The Mobile implementation demonstrates that the proposed JWT integration cannot satisfy the required token lifecycle and security policies.
- Operational requirements justify adopting a managed identity provider.
- New regulatory or security requirements materially change the authentication architecture.

Any reconsideration must preserve the separation between authentication infrastructure and business contexts.

## 9. References

### Architecture Decision Records

- ADR 001: Context Separation via Isolated Modules.
- ADR 003: Technology Stack Selection.
- ADR 007: Infrastructure Environment Segregation and Single-Repository Target.
- ADR 009: Type-Safe SQL Query Builder and Persistence Strategy (Kysely).
- ADR 0011: REST API Framework Selection (Hono).

### Technical Documentation

- Better Auth: https://www.better-auth.com/docs
- Better Auth Session Management: https://www.better-auth.com/docs/concepts/session-management
- Better Auth Hono Integration: https://www.better-auth.com/docs/integrations/hono
- Better Auth JWT Plugin: https://www.better-auth.com/docs/plugins/jwt
- Better Auth Database Configuration: https://www.better-auth.com/docs/concepts/database
- `jose`: https://github.com/panva/jose
- OWASP Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP Cross-Site Request Forgery Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html