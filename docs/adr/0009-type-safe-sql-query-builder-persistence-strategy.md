# ADR 009: Type-Safe SQL Query Builder and Persistence Strategy (Kysely)

## Status
Approved

## Date
2026-11-30

## Context

Smart Cart is a TypeScript/Node.js modular monolith organized around bounded contexts, DDD aggregates, Clean Architecture, explicit repository contracts, and application-layer orchestration for cross-context queries [ADRs 001, 002, 007, 008]. Domain entities and factories are deliberately independent of persistence technology.

The project must persist Purchase aggregates and their PurchaseItems while preserving historical transaction facts and the Purchase Context's isolation from Catalog internals. Persistence operations must support atomic aggregate writes, typed queries, migrations, and integration verification without making domain entities ORM models.

The project has considered Prisma and Drizzle ORM. Given the existing explicit domain model and repository abstraction, a traditional ORM's entity/model abstraction is not required for the MVP. A type-safe SQL query builder is sufficient and avoids introducing ORM-specific modeling into the domain or repository contracts.

## Decision

We will use **Kysely** as the TypeScript SQL query builder for database access, with **PostgreSQL** as the target relational database.

1. **Query and persistence layer:** Kysely will be used inside Infrastructure adapters for typed SQL queries and database interaction. Kysely APIs, types, and database-specific code must not leak into Domain entities, value objects, domain errors, or Application contracts.
2. **Repository contracts:** Domain/Application-facing repository interfaces remain technology-agnostic. Infrastructure adapters implement those contracts using Kysely.
3. **Domain mapping:** Repository adapters will explicitly map between persisted rows and domain aggregates. Purchase and PurchaseItem factories/reconstitution methods remain the mechanism for constructing domain objects; persistence row types are not domain types.
4. **Aggregate persistence:** Saving a Purchase and its PurchaseItems must be atomic. The repository adapter will use a database transaction so partial aggregate persistence is not possible. The repository contract and implementation must preserve the aggregate's integrity.
5. **Schema and migrations:** PostgreSQL schema changes will be managed through version-controlled SQL migrations, executed and tracked using Kysely's migration facilities. The SQL migration history is the authoritative database schema change record. Kysely's TypeScript `Database` interface is a compile-time description of the database schema, not a second runtime schema definition and not a source of business rules. Where practical, types may be generated from database schema/migrations to reduce drift; generated types must remain Infrastructure-only.
6. **Driver:** The PostgreSQL dialect will use the `pg` driver unless a documented technical requirement justifies changing it.
7. **Testing:** Repository integration and contract tests must exercise the Kysely adapter against an isolated PostgreSQL database or isolated database instance/schema. The InMemory repository remains an interim development/test aid until real persistence is implemented; it is not a substitute for adapter integration tests. This decision refines the implementation target in ADR 007 without changing the domain or repository contracts.
   * **Domain and Application Unit Tests:** Must remain independent of PostgreSQL and Kysely. Focused mocks or stubs may be used to isolate repository contracts where appropriate.
   * **Repository Integration Tests:** Must exercise the production persistence adapter using an isolated PostgreSQL test database.
   * **Repository Contract Tests:** Every active production repository adapter must satisfy the same repository behavior contracts.
   * **BDD Integration Tests:** Scenarios involving persistence must execute against the production repository adapter and an isolated PostgreSQL environment.
   * **In-Memory Implementations:** Temporary in-memory repositories may support early development but must not become a parallel long-term persistence strategy.

8. **Cross-context isolation:** Kysely must not be used to bypass bounded-context ownership. Purchase and Catalog queries remain owned by their respective context adapters. Cross-context composition continues to follow ADR 002; no direct internal imports or shared persistence model are introduced.
9. **No ORM adoption:** Prisma and Drizzle are not selected for the initial persistence implementation. Reconsider only if concrete requirements demonstrate that Kysely's query-builder approach creates material implementation or maintenance costs.

## Considered Alternatives

### 1. Drizzle ORM

**Advantages:** TypeScript schema definitions, relational query APIs, SQL-like query builder, and integrated Drizzle Kit migration tooling.

**Trade-offs for Smart Cart:** It is still an ORM/data framework with table/model and relational-query abstractions. These capabilities are useful but not currently required by the domain or repository design. Its schema-first workflow would also introduce another representation of database structure alongside SQL migration files if we choose SQL migrations as the authoritative record.

**Conclusion:** Technically viable and not rejected as a poor tool; not selected because the additional ORM abstractions are unnecessary for the current requirements.

### 2. Prisma ORM

**Advantages:** High-level data modeling, generated client, integrated tooling, and approachable developer experience.

**Trade-offs for Smart Cart:** Its model/client abstraction is more substantial than needed for explicit repository adapters and domain-owned aggregate mapping. It would be a less SQL-transparent persistence layer for this project's current approach.

**Conclusion:** Not selected.

### 3. Kysely (Chosen)

**Advantages:** Type-safe query composition, explicit SQL-oriented API, precise query/result inference, transactions, migration support, and a small conceptual surface area. It fits Infrastructure adapters without requiring domain entities to become ORM models.

**Trade-offs:** Database schema types need to be maintained or generated; mapping between rows and domain aggregates is explicit; Kysely does not provide a traditional ORM's entity lifecycle or automatic object mapping. Query builder type safety is compile-time safety, not runtime validation of data or business invariants.

**Conclusion:** Selected.

### 4. Raw SQL with a PostgreSQL driver only

**Advantages:** Maximum control and minimal abstraction.

**Trade-offs:** More manual query construction and result typing; greater risk of duplicated boilerplate and type drift.

**Conclusion:** Not selected because Kysely provides useful compile-time query checking and composability without introducing a traditional ORM.

## Consequences

### Positive

- Keeps persistence details outside Domain and Application contracts.
- Maintains explicit repository and aggregate boundaries.
- Provides compile-time checking and inferred query results for SQL queries.
- Supports PostgreSQL transactions for atomic aggregate persistence.
- SQL migrations provide a transparent, version-controlled database evolution history.
- Avoids introducing ORM model/lifecycle abstractions that the project does not currently need.
- Supports complex and evolving queries, including future price-comparison and cross-context application composition, while preserving context ownership.

### Negative

- Persistence row-to-domain mapping must be implemented and maintained explicitly.
- Compile-time database types can drift from the real database if migrations and type definitions are not verified.
- Kysely does not replace runtime validation, domain invariants, or repository contracts.
- Integration tests require an isolated PostgreSQL test environment and setup/teardown discipline.
- Developers must be comfortable with SQL and relational modeling.

## Implementation Guidelines

- Keep Kysely configuration, dialect, driver, table types, migration files, and repository adapters in Infrastructure.
- Do not import Kysely in Domain or Application layers.
- Prefer explicit column selection and parameterized query-builder APIs; use raw SQL only when justified and safely parameterized.
- Persist Purchase and PurchaseItems within one transaction.
- Preserve Purchase's historical immutability rules; repository methods must not expose arbitrary updates that violate registered-purchase invariants.
- Use migrations for schema changes; do not rely on runtime schema synchronization.
- Include migration and repository-adapter verification in CI.
- Continue using application-layer orchestration for cross-context queries as established in ADR 002. Do not create cross-context joins that violate ownership.

## References

- Kysely documentation: https://kysely.dev/docs/intro
- Kysely getting started: https://kysely.dev/docs/getting-started
- Kysely migrations: https://kysely.dev/docs/migrations
- Kysely transactions: https://kysely.dev/docs/transactions
- Drizzle comparison: https://kysely.dev/docs/comparisons/kysely-vs-drizzle
- ADR 001: Context Separation via Isolated Modules
- ADR 002: Query Segregation for Cross-Context Searches
- ADR 007: Infrastructure Environment Segregation and Single-Repository Target
- ADR 008: PurchaseItem–Product Association Ownership
