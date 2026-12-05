
# ADR 010: Shared Kernel Currency Reference Data

## Status
Approved

## Date
2026-12-04

## Context

Smart Cart uses monetary values in more than one Bounded Context.
Purchase stores purchase totals and purchase-item prices. Catalog may
also need monetary values for product-related information.

Currency codes are shared reference data. Their definition and supported
values should not be owned independently by Purchase or Catalog.

Placing the currency reference table inside the Purchase migration
would make another context depend conceptually on Purchase-owned
infrastructure.

The project uses a Modular Monolith with explicit Bounded Context
boundaries and a small Shared Kernel for concepts intentionally shared
between contexts.

## Decision

The currency reference model will be maintained by the Shared Kernel.

1. **Ownership:** The Shared Kernel owns the supported currency reference
   data. Purchase and Catalog may reference it but do not own or duplicate it.

2. **Initial supported currencies:** The initial supported codes are:
   BRL, USD, EUR, GBP, and JPY.

3. **Database representation:** A `currencies` reference table will store
   the supported currency codes. Its primary key is the three-character
   currency code.

4. **Validation:** The database will enforce the uppercase three-letter
   format and use foreign keys to reject currency codes that are not
   registered in the reference table.

5. **Scope:** The initial five codes are the currencies supported by
   Smart Cart. This table is not intended to represent the complete
   ISO 4217 catalog.

6. **Context usage:** Context-owned monetary columns may reference
   `currencies.code`. This shared reference-data relationship does not
   permit direct foreign keys between Purchase-owned and Catalog-owned
   business tables.

7. **Migration ownership:** Currency table creation and initial data
   belong to the Shared Kernel migration. Context-specific migrations
   must not recreate or seed the currency table.

8. **Migration ordering:** The Shared Kernel currency migration must be
   applied before any context migration that references `currencies`.

9. **Shared Kernel scope:** The Shared Kernel must remain small and
   explicit. It must not become a general-purpose location for unrelated
   utilities or concepts that merely happen to be reused.

10. **Database schema:** The `currencies` table remains in the PostgreSQL
    `public` schema for the current implementation. Architectural
    ownership is expressed through source organization and migration
    ownership; a separate PostgreSQL schema is not introduced by this ADR.

## Consequences

### Positive

- Currency reference data has one clear owner.
- Purchase and Catalog can validate currency codes consistently.
- Currency codes are not duplicated across contexts.
- Foreign keys enforce supported currency references at the database level.
- The Shared Kernel remains explicit and limited in scope.

### Negative

- Context migrations depend on the Shared Kernel migration being applied first.
- Adding or removing a supported currency requires updating the shared
  reference data through a controlled database migration.
- Changes to shared currency semantics require coordination among
  consuming contexts.

## Implementation Guidelines

- Keep the currency migration under
  `src/shared-kernel/infrastructure/migrations/`.
- Keep Purchase-specific tables under
  `src/purchase-context/infrastructure/migrations/`.
- Do not create currency tables or duplicate currency seed data inside
  Purchase or Catalog migrations.
- Ensure the migration mechanism applies shared migrations before
  dependent context migrations.
- Keep Kysely and PostgreSQL-specific types in Infrastructure, as
  established by ADR 009.

## References

- ADR 001: Context Separation via Isolated Modules
- ADR 002: Query Segregation for Cross-Context Searches
- ADR 009: Type-Safe SQL Query Builder and Persistence Strategy (Kysely)
- `docs/domain-data-mapping.md`
