# ADR 0011 — REST API Framework Selection (Hono)

- **Status:** Accepted
- **Date:** 2026-12-16
- **Decision:** Adopt Hono 5 as the HTTP framework for the Smart Cart REST API.

## 1. Context

Smart Cart requires an HTTP framework to expose its application use cases through a REST API consumed by the Flutter client.

The backend is built with TypeScript and follows a Modular Monolith architecture based on Domain-Driven Design and explicit bounded-context boundaries.

The architecture already establishes the following principles:

- Domain and Application layers must remain independent of HTTP frameworks.
- HTTP handlers act as inbound adapters and delegate business operations to Application use cases.
- Infrastructure dependencies are assembled through explicit dependency injection in the Composition Root.
- Persistence technologies, including Kysely and PostgreSQL, remain restricted to Infrastructure.
- Request validation and HTTP error translation belong at the API boundary.
- The framework must not dictate the internal architecture of the bounded contexts.

Three frameworks were evaluated: Hono, Fastify, and NestJS.

The evaluation considered architectural fit, developer experience, ecosystem maturity, community activity, integration capabilities, runtime characteristics, and local benchmark results.

## 2. Decision Drivers

The primary decision drivers are:

1. **Architectural compatibility:** Preserve the existing Clean Architecture and DDD boundaries without introducing unnecessary abstractions.
2. **Developer experience:** Keep HTTP handlers, validation, middleware, and route composition straightforward.
3. **Ecosystem maturity:** Provide reliable integrations for TypeScript, Zod, OpenAPI, authentication, and testing.
4. **Maintainability:** Minimize framework-specific complexity and unnecessary infrastructure.
5. **Runtime performance:** Provide sufficient throughput and latency for the expected application workload.
6. **Community and ecosystem evolution:** Consider current adoption, community activity, documentation, and ongoing development.
7. **Runtime flexibility:** Preserve the possibility of using other supported runtimes or deployment environments when needed.

## 3. Evaluation Matrix

The following matrix summarizes the qualitative assessment of the three candidates.

| Evaluation criterion | Hono | Fastify | NestJS |
|---|---|---|---|
| Architectural fit with current design | Excellent | Excellent | Good |
| Lightweight HTTP layer | Excellent | Very good | Moderate |
| TypeScript support | Native | Strong | Strong |
| Zod integration | Direct integration | Through type-provider integration | Through additional integration |
| OpenAPI support | Available through ecosystem packages | Available through plugins | Available through ecosystem integrations |
| Middleware and request lifecycle | Middleware composition | Hooks and lifecycle | Guards, interceptors, pipes |
| Plugin ecosystem | Growing | Established | Established |
| Community activity | Strong recent momentum | Established community | Established community |
| Node.js integration | Through Node adapter | Native | Through platform adapter |
| Runtime portability | Stronger Web Standards orientation | Primarily Node.js-oriented | Primarily Node.js-oriented |
| HTTP testing | `app.request()` | `app.inject()` | Testing utilities |
| Built-in application architecture | Minimal | Minimal | More opinionated |
| Serialization and response schemas | Relies more on application/ecosystem | Integrated schema-based capabilities | Framework and adapter dependent |
| Performance in local benchmark | Close to Fastify | Highest measured throughput | Lowest measured throughput |

The qualitative ratings reflect the project's requirements and the evaluated integration approaches. They are not universal rankings of the frameworks.

### 3.1. Local Benchmark Results

The local benchmark was executed using Node.js 24.22.0 and Autocannon 9.0.0.

The benchmark evaluated:
- `GET /health`
- `POST /purchases`, including Zod validation
- 1, 50, and 100 concurrent connections

Requests per second:

| Scenario | Connections | Fastify | Hono | NestJS |
|---|---:|---:|---:|---:|
| GET /health | 1 | 20,741 | 18,937 | 16,601 |
| GET /health | 50 | 20,430 | 19,315 | 17,747 |
| GET /health | 100 | 18,869 | 18,670 | 15,662 |
| POST /purchases | 1 | 13,149 | 12,278 | 10,738 |
| POST /purchases | 50 | 13,167 | 12,662 | 11,178 |
| POST /purchases | 100 | 12,681 | 12,386 | 11,245 |

At 100 concurrent connections, measured latency was:

| Scenario | Framework | p50 | p90 | p97.5 | p99 |
|---|---|---:|---:|---:|---:|
| GET | Fastify | 4 ms | 6 ms | 7 ms | 9 ms |
| GET | Hono | 5 ms | 6 ms | 7 ms | 7 ms |
| GET | NestJS | 6 ms | 7 ms | 8 ms | 9 ms |
| POST | Fastify | 7 ms | 9 ms | 10 ms | 11 ms |
| POST | Hono | 7 ms | 8 ms | 9 ms | 9 ms |
| POST | NestJS | 8 ms | 9 ms | 10 ms | 12 ms |

Fastify achieved the highest throughput in the tested scenarios. Hono remained close, with a smaller measured difference in the POST scenario at higher concurrency.

All three frameworks completed the benchmark scenarios with zero reported errors, timeouts, and non-2xx responses.

**Benchmark limitations:**

- The benchmark used in-memory handlers and did not include PostgreSQL operations.
- It did not represent the complete production request lifecycle.
- Authentication, database transactions, cross-context orchestration, and external integrations were not measured.
- The results represent a local execution, not a statistically comprehensive benchmark campaign.
- The benchmark harness used dependency versions that should be pinned to ensure reproducibility.

The benchmark is supporting evidence, not the primary decision criterion.

### 3.2. Community and Ecosystem Assessment

Hono has shown significant recent community interest, with discussions and reported production usage during 2026.

The community signal is considered positive because it can contribute to:
- More integration examples and practical implementation patterns.
- Faster discovery of common issues and solutions.
- Continued development of middleware and ecosystem packages.
- Greater availability of implementation experience.

However, community discussions and reported usage are qualitative evidence. They do not establish the total number of production deployments or prove that Hono has surpassed Fastify or NestJS in overall adoption.

Fastify and NestJS retain established ecosystems and extensive histories of use.

## 4. Decision

Adopt **Hono 5** as the HTTP framework for the Smart Cart REST API, using its Node.js adapter for the initial backend deployment.

Hono was selected because it provides a lightweight HTTP layer, direct integration with Zod, TypeScript support, and a Web Standards-oriented programming model.

Most importantly, it fits the existing application architecture without requiring changes to the Domain or Application layers.

The decision prioritizes simplicity, explicit composition, architectural independence, and ecosystem evolution over small differences in synthetic benchmark throughput.

## 5. Implementation Guidelines

### 5.1. HTTP Boundary

Hono will be restricted to the HTTP delivery layer.

Route handlers must:
- Parse and validate incoming requests.
- Obtain authenticated user context from the authentication boundary.
- Invoke the appropriate Application use case.
- Translate application and domain outcomes into HTTP responses.

Route handlers must not:
- Implement business rules.
- Access Kysely or PostgreSQL directly.
- Instantiate repositories.
- Depend on internal persistence models.
- Orchestrate business workflows that belong in the Application layer.

### 5.2. Validation

Zod will be used for HTTP request validation.

The initial implementation will use:
- `hono`
- `@hono/node-server`
- `@hono/zod-validator`
- `zod`

HTTP schemas must validate transport contracts without duplicating domain invariants.

Business validation remains the responsibility of the Domain and Application layers.

### 5.3. Application Composition

The application will use explicit dependency injection.

The Composition Root will assemble:
- PostgreSQL connection pool.
- Kysely database instance.
- Infrastructure repository implementations.
- Application use cases.
- Authentication dependencies.
- Hono application and HTTP server.

No general-purpose dependency injection container will be introduced solely to support Hono.

### 5.4. Error Handling

The HTTP boundary will translate known application and domain errors into appropriate HTTP status codes.

Unexpected errors will be handled centrally and must not expose internal implementation details to clients.

### 5.5. Testing

HTTP routes will be tested using Hono's `app.request()` interface.

The initial vertical slice will validate `POST /api/v1/purchases` using the existing `RegisterPurchaseUseCase`.

Tests must verify:
- Successful request handling.
- Request validation failures.
- Authentication failures.
- Domain and application error translation.
- Correct propagation of the authenticated user identity.
- Independence from the real HTTP network listener.

Existing domain, application, BDD, and PostgreSQL integration tests remain unchanged.

### 5.6. API Documentation

OpenAPI integration is intentionally deferred.

When introduced, the selected approach should reuse the existing Zod contracts rather than maintain separate validation and documentation schemas.

## 6. Consequences

### Positive

- A lightweight HTTP layer aligned with the existing architecture.
- No need to introduce framework-specific application modules or a DI container.
- Direct Zod integration for request validation.
- Clear separation between HTTP concerns and business logic.
- Web Standards-oriented APIs provide additional runtime flexibility.
- A growing ecosystem and active community provide opportunities for future integrations.

### Negative

- Some capabilities that are more integrated into Fastify must be assembled through middleware or additional packages.
- The Node.js server requires the Hono Node adapter.
- The project remains responsible for defining application structure, error conventions, authentication integration, and operational policies.
- Hono 5 is a recent major version, so compatibility and ecosystem changes must be monitored.
- Some integrations may require additional evaluation before adoption.

### Neutral

- The existing Domain and Application layers do not need to change.
- PostgreSQL, Kysely, repositories, and transaction boundaries remain unchanged.
- The choice of Hono does not determine the authentication protocol or API versioning strategy.
- The choice does not guarantee that the entire application can run on other runtimes without adaptation.

## 7. Verification and Acceptance Criteria

The decision will be validated through the initial Hono vertical slice.

The implementation is considered verified when:

1. `POST /api/v1/purchases` invokes the existing `RegisterPurchaseUseCase`.
2. Request validation is performed at the HTTP boundary.
3. Authenticated identity is obtained outside the request body.
4. No Domain or Application code imports Hono.
5. No HTTP handler accesses Kysely or PostgreSQL directly.
6. HTTP tests run without opening a network port.
7. Existing unit, BDD, and PostgreSQL integration tests continue to pass.
8. TypeScript type checking and production build succeed.

## 8. Reconsideration Conditions

This decision should be reconsidered if:

- Hono introduces compatibility or maintenance problems that materially affect the backend.
- Required integrations become difficult to maintain or unavailable.
- Production measurements identify HTTP framework overhead as a meaningful bottleneck.
- The project adopts a runtime or deployment environment for which the selected Hono adapter is unsuitable.
- The framework's maintenance or security posture changes materially.

Any reconsideration must be supported by concrete project requirements and implementation evidence rather than popularity metrics alone.

## 9. References

- ADR 003 — Technology Stack.
- ADR 006 — Automated BDD Test Harness.
- ADR 007 — Infrastructure Environment Segregation.
- ADR 009 — Type-Safe SQL Query Builder and Persistence Strategy (Kysely).
- ADR 010 — Shared Kernel Currency Reference Data.
- Local benchmark: `smart-cart-framework-benchmark/results/results.json`.
- Hono documentation: https://hono.dev/
- Hono Zod Validator: https://github.com/honojs/middleware/tree/main/packages/zod-validator
- Hono Zod OpenAPI: https://github.com/honojs/middleware/tree/main/packages/zod-openapi
- Fastify documentation: https://fastify.dev/
- NestJS documentation: https://docs.nestjs.com/