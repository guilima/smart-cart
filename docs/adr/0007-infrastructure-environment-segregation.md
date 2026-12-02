# ADR 007: Infrastructure Environment Segregation and Single-Repository Target

## Status
Approved

## Context
The project needs database-layer decoupling and fast, isolated BDD execution. Maintaining parallel in-memory and SQL repository implementations indefinitely can introduce duplicated maintenance effort. At the same time, introducing a production database too early can slow domain modeling and test development.

## Decision

We will use an evolutionary approach:

1. **Interim Phase (MVP):** Use an ephemeral `InMemoryPurchaseRepository` in `infrastructure/repositories/` to support domain modeling without requiring database configuration.
2. **Production Target Phase:** When a persistent database adapter is introduced, target a single production repository adapter per aggregate (for example, `SqlPurchaseRepository`) and retire the parallel in-memory repository implementation as an active repository strategy. This transition does not depend on adopting an ORM; a SQL query builder or another persistence technology is sufficient.
3. **Testing Target:** Vitest should exercise the production repository adapter using an isolated local database instance or equivalent isolated database environment when that persistence layer exists. Unit tests may use focused mocks or stubs of repository interfaces where appropriate, without maintaining a second full repository implementation.
4. **Context scope:** This ADR defines the Purchase Context repository strategy. It does not prescribe the future persistence implementation, scheduling, or execution infrastructure for Catalog product-identity-resolution processing.

## Consequences

* **Positive:** Keeps early domain modeling free from premature database configuration.
* **Positive:** Reduces long-term repository duplication and allows tests to exercise the same persistence adapter used in production.
* **Positive:** Preserves fast unit testing through focused mocks or stubs without requiring a parallel in-memory repository implementation.
* **Negative:** A migration of test setup will be required when production persistence is introduced.