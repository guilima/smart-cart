# Smart Cart CI & Multi-Agent Verification Policy

## Purpose

This policy defines mandatory, executable verification gates for the Smart Cart modular monolith. Its purpose is to prevent architectural violations, behavioral divergence, historical data corruption, and integration regressions during local development and CI/CD execution.

A policy requirement is considered enforced only when an automated check exists, is invoked by the required verification workflow, and fails when the corresponding rule is violated.

Verification requirements must reflect the approved architectural decisions and the current implementation phase. Requirements that have not yet been automated must be explicitly identified as pending enforcement rather than presented as active CI guarantees.

---

## 1. Gherkin Compliance Gate

### Requirements

- Every application use case and core domain capability must be associated with at least one relevant `.feature` file authored or approved by the Product Owner Agent.
- Every `.feature` file included in the automated BDD suite must pass Gherkin syntax validation.
- Every referenced step must resolve to a registered TypeScript step definition.
- All mandatory scenarios must execute successfully through Vitest and the configured Gherkin integration plugin.
- The repository must provide a traceable mapping between application use cases or core domain capabilities and their corresponding feature specifications.
- Scenarios covering deferred Product identity resolution must verify that Purchase registration does not depend on successful Catalog resolution.
- Scenarios covering unresolved or ambiguous product references must verify that no unsupported Product association is created.
- Business assertions must verify expected outcomes rather than merely execute application code.

### Enforcement

The required test command must execute the configured BDD validation and test suite.

Missing step definitions, invalid feature files, and failing mandatory scenarios must produce a non-zero exit code.

Requirement-to-feature traceability must be validated separately from scenario execution. A passing test suite alone does not prove that all required behaviors have been specified.

The selected Gherkin integration plugin must remain compatible with the configured Vitest version. The exact plugin package and version must be verified against the repository configuration.

### Failure Condition

The verification workflow must fail if a mandatory feature specification is invalid, a referenced step is undefined, a mandatory scenario fails, or a required use case lacks its documented feature mapping.

Reference: ADR 006 — Automated BDD Test Harness via Vitest Plugin.

---

## 2. Bounded Context Isolation Gate

### Architectural Rules

- `Purchase Context` must not import internal implementation modules from `Catalog Context`.
- `Catalog Context` must not import internal implementation modules from `Purchase Context`.
- Cross-context communication must occur through explicitly defined public contracts, interfaces, or application-level gateways.
- Domain layers must not depend on infrastructure implementations or framework-specific adapters.
- Application layers must coordinate use cases through contracts without exposing internal persistence or domain implementations across context boundaries.
- Cross-context references must use stable, opaque identifiers and approved contract types rather than internal domain entities, repositories, or database models.
- Each Bounded Context must own its entities, business rules, repositories, and persistence operations.
- Cross-context logical relationships must not introduce database-level foreign keys between the Bounded Contexts.

### Ownership Rules

- `Purchase Context` owns `Purchase`, `PurchaseItem`, and the generation and lifecycle of `PurchaseItemId`.
- `Catalog Context` owns `Product`, `Merchant`, `ProductId`, product identity resolution, and `PurchaseItemProductAssociation`.
- `Purchase Context` must not store or manage `ProductId` as part of its historical PurchaseItem data.
- `Catalog Context` may retain `PurchaseItemId` as an opaque external identifier when recording a confirmed Product association.

Context isolation does not prohibit communication between contexts. It prohibits dependencies on another context's internal implementation or ownership of its data.

### Enforcement

Automated dependency rules, linting restrictions, or architecture tests must validate the permitted dependency directions for both contexts and the approved layer boundaries.

The verification must cover supported import forms, including relative imports and configured aliases.

A text search may be used as a supplementary diagnostic but must not be treated as the sole architecture enforcement mechanism.

### Failure Condition

Any dependency that violates the approved context boundaries, identifier ownership, or layer dependency rules must cause the architecture verification command to fail.

References:
- ADR 001 — Context Separation via Isolated Modules.
- ADR 008 — Purchase Item–Product Association Ownership.

---

## 3. Purchase Historical Integrity Gate

### Requirements

The `Purchase Context` owns the historical facts extracted from purchase documents.

Automated tests must verify that:

- **Purchase Registration:** A purchase can be registered without requiring successful Product identity resolution.
- **PurchaseItem Identity:** Every registered purchase line has a stable `PurchaseItemId` generated and owned by Purchase.
- **Original Data Preservation:** Original extracted descriptions and merchant-specific SKU/code values are preserved when available.
- **Historical Values:** Purchase date, quantity, unit price, line total, merchant reference, and transaction-location snapshot are preserved after registration.
- **Historical Immutability:** Catalog identity resolution must not modify registered Purchase or PurchaseItem facts.
- **Transaction Location:** The historical transaction-location snapshot must remain independent of the Merchant's current address.
- **Correction Safety:** Corrections to proven source or extraction errors must follow an explicit, auditable correction process.

Product identity resolution and Catalog enrichment must never silently rewrite historical descriptions, merchant references, quantities, prices, purchase dates, or transaction-location snapshots.

### Enforcement

Domain and application tests must verify the immutable behavior of registered Purchase and PurchaseItem records.

Integration tests must verify that Catalog identity resolution and association updates do not mutate Purchase-owned historical data.

### Failure Condition

The verification workflow must fail if a registered Purchase or PurchaseItem is modified by Catalog enrichment, if historical transaction values are silently overwritten, or if Purchase registration requires a resolved Product identity.

Reference: ADR 001 — Context Separation via Isolated Modules.

---

## 4. Product Identity Resolution Gate

### Requirements

The `Catalog Context` owns Product identity resolution and the resulting `ProductId`.

Automated tests must verify the following behaviors:

- **Deferred Resolution:** Purchase registration succeeds even when a product reference remains unresolved.
- **Internal Product Identity:** `ProductId` is generated and owned by Catalog. It is not derived from a receipt description or merchant SKU.
- **Merchant-Specific References:** Catalog maintains product references associated with their originating Merchant, including merchant SKU and original or normalized descriptions when available.
- **Evidence-Based Matching:** Candidate identification may use available evidence such as full CNPJ, CNPJ root, merchant SKU, descriptions, brand, package size, unit, weight, volume, flavor, and variant.
- **No Forced Matching:** Ambiguous or inconclusive references must remain unresolved rather than being automatically associated with an unsupported Product.
- **No False Product Creation:** Failure to find an existing match is not, by itself, sufficient evidence that a new Product should be created.
- **Separate Processing:** Product identity resolution must operate independently from initial purchase registration and may process accumulated unresolved references.
- **Evidence Provenance:** Catalog must retain sufficient information to explain accepted associations and support their correction when necessary.

A matching rule must not treat CNPJ, CNPJ root, merchant SKU, or description similarity as an absolute guarantee of global Product identity.

The first eight digits of a normalized CNPJ may be derived at runtime when useful for candidate identification. They must not be persisted as a separate Merchant identity field.

A `MerchantGroup` entity is not required by the approved domain model.

### Enforcement

Automated domain, application, and integration tests must cover the identity-resolution behavior implemented in Catalog.

Test cases must include sufficient evidence, insufficient evidence, conflicting evidence, unresolved references, and subsequent resolution where applicable.

Candidate discovery must be distinguished from an accepted Product association.

### Failure Condition

The verification workflow must fail if an unresolved or ambiguous reference is automatically treated as a confirmed Product, if an unsupported identity is created or associated, or if identity resolution modifies Purchase-owned historical facts.

Reference: ADR 004 — Deferred Product Identity Resolution.

---

## 5. Merchant Identity and Geographic Integrity Gate

### Requirements

The `Catalog Context` owns Merchant identity and its current known geographic profile. The `Purchase Context` owns the historical location associated with each transaction.

Automated tests must verify:

**Merchant Identity**

- **CNPJ Uniqueness:** A complete 14-digit CNPJ identifies one Merchant branch and must be unique in Catalog.
- **Branch Separation:** Branches sharing the same eight-digit CNPJ root must remain distinct Merchant identities.
- **CNPJ Root Derivation:** The CNPJ root may be derived at runtime but must not be persisted as a separate Merchant identity field.
- **Merchant Upsert:** CNPJ-matched ingestion must reuse an existing Merchant identity or create a new Merchant when the CNPJ is not registered.
- **Non-Destructive Update:** Missing, blank, malformed, or lower-confidence incoming data must not overwrite valid known Merchant profile values.
- **Temporal Evidence:** Delayed imports of older purchases must not roll the current Merchant profile back to an older address.

**Geographic Integrity**

- The current Merchant address and geographic attributes belong to Catalog.
- The historical transaction-location snapshot belongs to Purchase.
- Updating a Merchant's current address must never change the location snapshot stored on an existing Purchase.
- Missing address fields or coordinates must remain unknown rather than being fabricated.
- Coordinates must retain provenance and must not be represented as verified when they are only estimated.
- Historical Purchase coordinates must represent the transaction location and must not be copied automatically from the Merchant's current coordinates.

**Geographic Query Semantics**

- Nearby-merchant discovery uses the current Merchant geographic profile maintained by Catalog.
- Historical price searches and comparisons use the transaction-location snapshot stored by Purchase.
- Merchant relocation must not retroactively relocate historical purchase observations.

### Enforcement

Automated tests must verify CNPJ uniqueness, branch separation, and non-destructive Merchant profile updates.

Integration tests must verify that delayed imports do not replace newer Merchant address information with older evidence.

Tests must also verify that Merchant profile updates cannot modify historical Purchase location fields.

### Failure Condition

The verification workflow must fail if distinct branches sharing a CNPJ root are merged into one Merchant identity, if invalid or stale evidence overwrites valid current data, or if a Merchant address update changes historical Purchase locations.

References:
- ADR 005 — Merchant Identity via CNPJ and Current Address Upsert.
- ADR 002 — Query Segregation for Cross-Context Searches.

---

## 6. PurchaseItem–Product Association Integrity Gate

### Requirements

The `Catalog Context` owns the logical association between `PurchaseItemId` and `ProductId`, represented by `PurchaseItemProductAssociation`.

Automated tests must verify:

- **Identifier Ownership:** Purchase generates and owns `PurchaseItemId`; Catalog generates and owns `ProductId`.
- **Association Ownership:** Only Catalog manages the confirmed association between these identifiers.
- **Accepted Matches Only:** An association may be recorded only after the identity-resolution policy accepts the match.
- **Unresolved Items:** An unresolved or ambiguous PurchaseItem has no confirmed Product association and remains eligible for later resolution.
- **Bidirectional Lookup:** The association must support both `ProductId → PurchaseItemIds` and `PurchaseItemId → ProductId`.
- **No Purchase Mutation:** Creating, resolving, or correcting an association must not modify the original PurchaseItem.
- **Association Correction:** Reassignment or correction must follow Catalog's association lifecycle and audit policy.
- **No Cross-Context Foreign Key:** The association may retain an opaque PurchaseItemId but must not create a database foreign key into Purchase Context.
- **Single Current Association:** The initial model allows one current confirmed Product association per PurchaseItem.

The association must not be represented as a `product_id` field owned by Purchase or embedded into the historical PurchaseItem.

### Enforcement

Catalog domain and repository tests must verify association creation, retrieval, and correction according to the approved association contract.

Integration tests must verify both lookup directions and ensure that unresolved PurchaseItems are not returned as confirmed Product observations.

### Failure Condition

The verification workflow must fail if an association is created without an accepted identity match, if an unresolved PurchaseItem is treated as confirmed, if the association cannot support the required lookup directions, or if association operations mutate Purchase-owned historical facts.

Reference: ADR 008 — Purchase Item–Product Association Ownership.

---

## 7. Cross-Context Query Composition Verification

### Requirements

Application-layer query orchestrators must have tests covering the composition of data retrieved from `Purchase Context` and `Catalog Context`.

Mandatory cases must include:

- Correct association of transaction records with Catalog metadata.
- Handling of identifiers that have no corresponding Catalog record or confirmed Product association.
- Explicit handling of failures or incomplete results from a dependent context.
- Validation of the final response against its declared output contract.
- Preservation of transaction-specific historical values during metadata hydration.
- Correct use of opaque identifiers and public contracts without accessing another context's internal persistence.
- Correct handling of the Catalog-owned `PurchaseItemProductAssociation`.

Both approved query directions must be verified.

### Product-Centric Price History

Integration tests must verify that:

1. Catalog receives a `ProductId` and returns its associated `PurchaseItemIds`.
2. Purchase retrieves the corresponding historical PurchaseItems and parent Purchase facts.
3. The application composes the observations, including price, quantity, purchase date, and Merchant reference.
4. Catalog supplies Merchant display or geographic data when needed.
5. Unresolved PurchaseItems are not silently included as confirmed instances of the Product.

### Purchase-Centric Price Comparison

Integration tests must verify that:

1. Purchase retrieves the target PurchaseItem and its parent Purchase metadata.
2. Catalog resolves the target `PurchaseItemId` into a confirmed `ProductId`.
3. Catalog returns other `PurchaseItemIds` associated with that ProductId.
4. Purchase retrieves the corresponding historical observations.
5. The application applies the declared date window and geographic scope.
6. Historical geographic filtering uses the location snapshot stored on each Purchase.
7. Price comparisons account for comparable package sizes, quantities, and units.
8. The comparison response identifies its benchmark and available sample coverage.

### Error Handling and Read-Model Evolution

Tests must verify the application's defined error-handling behavior rather than assuming that every cross-context failure must produce the same response.

If a future read-model projection is introduced, tests must ensure that it remains a query optimization and does not replace Purchase or Catalog as the source of truth.

### Failure Condition

Incorrect data composition, unsupported Product associations, unhandled required failure cases, invalid output payloads, or violations of historical and geographic integrity must cause the relevant test gate to fail.

Reference: ADR 002 — Query Segregation for Cross-Context Searches.

---

## 8. Repository Contract Verification

### Requirements

Every active repository adapter must satisfy the behavioral contract defined for its repository interface.

The contract must specify the expected behavior for supported operations, including:

- Saving and retrieving entities.
- Preserving persisted business values and identifiers.
- Handling missing records and duplicate identifiers according to the interface contract.
- Maintaining the required domain invariants and transaction semantics.
- Preserving the ownership and isolation boundaries of the corresponding Bounded Context.

The same applicable contract tests must run against every active adapter implementing the same repository contract.

### Environment Policy

**MVP Phase**

- The ephemeral `InMemoryPurchaseRepository` may be used for rapid, isolated tests as defined by ADR 007.
- Domain and application tests must verify expected repository behavior through the defined contracts.
- The in-memory implementation must remain an interim testing strategy, not a permanent parallel production repository.

**Production Persistence Phase**

When a production persistence layer and ORM are introduced:

- The production repository adapter must receive adapter-level verification against an isolated local database instance or suitable ORM test facilities.
- Mock-based tests may supplement these tests but must not be treated as proof of actual persistence behavior.
- The long-term target is a single production repository adapter per aggregate.
- The parallel in-memory repository implementation must be retired as the long-term repository strategy.

ADR 007 defines the Purchase Context repository strategy. It does not prescribe the future persistence implementation or execution infrastructure for Catalog identity-resolution processing.

### Failure Condition

A repository adapter that violates its declared behavioral contract, data ownership rules, or historical integrity requirements must fail the repository verification gate.

Reference: ADR 007 — Infrastructure Environment Segregation and Single-Repository Target.

---

## 9. Verification Workflow

### Requirements

The repository must expose documented commands for the required verification gates.

The required CI workflow must:

1. Install dependencies using the repository's lockfile.
2. Run configured static analysis, type-checking, and architectural checks.
3. Validate Gherkin specifications and execute mandatory scenarios.
4. Run repository contract tests applicable to the current persistence implementation.
5. Run application integration tests covering mandatory cross-context query flows.
6. Verify relevant domain integrity rules, including identifier ownership, deferred identity resolution, historical immutability, Merchant identity, and geographic data separation.
7. Exit with a non-zero status if any mandatory gate fails.

Pre-commit checks may run a subset of these gates for faster feedback. CI remains the authoritative enforcement point for the complete required verification suite.

### Environment and Reproducibility

- Dependency installation must use the repository's lockfile.
- Verification commands must be reproducible in the documented development environment.
- The workflow must reflect the actual implementation phase.
- Production database adapter tests must not be required while the project is still using the approved MVP in-memory repository.
- Commands and scripts documented as mandatory must exist in the repository and be executable in the configured environment.

### Enforcement Status

Verification requirements must be classified according to their actual implementation state:

- **Implemented:** An automated check exists, is invoked by the required workflow, and fails when the rule is violated.
- **Pending Enforcement:** The requirement is approved, but its automated check or workflow integration has not yet been implemented.
- **Not Applicable Yet:** The requirement belongs to a future implementation phase and is not currently applicable.

A check must not be described as enforced until it satisfies the complete enforcement definition.

### Failure Condition

The required CI workflow must fail if any implemented mandatory gate fails, if a required command is missing, or if the workflow omits a verification gate that is mandatory for the current implementation phase.

References:
- ADR 003 — Technology Stack Selection.
- ADR 006 — Automated BDD Test Harness via Vitest Plugin.
- ADR 007 — Infrastructure Environment Segregation and Single-Repository Target.

---

## 10. Policy Maintenance and Documentation Consistency

### Requirements

Architectural rules, feature mappings, repository contracts, domain-to-data mappings, and verification scripts must evolve together with the implementation.

Any change to the following must trigger a review of the relevant verification requirements:

- Bounded Context boundaries or layer dependencies.
- Identifier ownership and cross-context contracts.
- Purchase and PurchaseItem historical facts or correction rules.
- Product identity-resolution strategy and matching evidence.
- Merchant identity, CNPJ handling, or current geographic profile.
- PurchaseItem–Product association lifecycle and lookup behavior.
- Query composition, comparison semantics, or read-model strategy.
- Repository contracts or persistence implementation.
- Technology stack or automated test harness.

### Documentation Consistency

The following documents must remain consistent:

- Architecture Decision Records under `docs/adr/`.
- `docs/domain-data-mapping.md`.
- Root `README.md`.
- This CI & Multi-Agent Verification Policy.
- Relevant Gherkin feature specifications and automated tests.

The documents have distinct responsibilities:

- **ADRs:** Record approved architectural decisions and their rationale.
- **README:** Present the project's purpose, architecture, operational principles, and development workflow.
- **Domain-to-Data Mapping:** Describe logical data ownership, persistence structures, and relationships.
- **CI & Multi-Agent Verification Policy:** Define the executable checks required to protect the approved architecture and behavior.
- **Gherkin Specifications:** Describe business behavior through executable scenarios.

The policy must not duplicate the full content of ADRs or the data mapping. It must translate their approved rules into verifiable requirements.

### Enforcement

Changes to approved architectural decisions must include corresponding updates to affected documentation, feature specifications, automated tests, and verification scripts.

When a new ADR is approved or an existing ADR is materially changed, this policy must be reviewed for new, obsolete, or modified verification requirements.

### Failure Condition

A change must not be considered architecturally compliant if it introduces a documented architectural change without the corresponding required updates to verification requirements and affected documentation.

If a required check is not yet implemented, it must be recorded as Pending Enforcement rather than described as an active CI guarantee.