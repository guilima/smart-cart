# Smart Cart 🛒

An intelligent, full-stack mobile application ecosystem designed to record real grocery and retail purchases and turn their history into useful, localized price comparisons. Smart Cart combines a cross-platform mobile client built with **Flutter (Dart)** and a modular backend built with **Node.js and TypeScript**, guided by **Domain-Driven Design (DDD)**, **Clean Architecture**, and **Behavior-Driven Development (BDD)**.

---

## 🧭 What is Smart Cart?

**Smart Cart** records real purchase transactions, including the items, quantities, prices, merchant, date, and available transaction-location information. Its goal is to make a consumer's purchase history useful for understanding price variations and comparing equivalent products across merchants, dates, and geographic areas.

The system is organized around two principal Bounded Contexts:

1. **The Client App (Flutter/Dart):** A cross-platform mobile application through which consumers can import or register purchase information and consult their purchase history and price comparisons.
2. **The Backend Core (Node.js/TypeScript):** A modular backend that preserves historical purchase facts, maintains merchant and product catalog data, and coordinates product identity resolution and cross-context queries.

A key architectural principle is that **recording a purchase must not depend on successfully identifying every product in its receipt**. Product identity can be resolved later, when sufficient evidence is available.

### 📜 Etymology & Naming Strategy

The name represents the relationship between everyday shopping and the intelligence applied to its records:

* **Cart:** Represents the consumer's shopping activity and the collection of real purchase information.
* **Smart:** Reflects the system's ability to organize purchase evidence, preserve historical facts, resolve product identities progressively, and turn accumulated records into useful comparisons.

The intelligence is not based on assuming that receipt descriptions or merchant item codes are globally unique. Instead, the Catalog evaluates available evidence while keeping uncertain product references unresolved until a reliable association can be established.

---

## 🚫 What Smart Cart is NOT

To keep engineering priorities focused and prevent scope creep, the current project boundaries should be explicit:

* **It is NOT an E-commerce Platform:** Smart Cart does not process merchant orders, manage warehouse inventory, arrange shipping, or trigger payments to merchants.
* **It is NOT a Real-Time Price Collection Platform:** Its initial price-comparison model is based on historical observations from real purchases. Real-time supermarket price collection is not an established capability or requirement in the current ADRs.
* **It is NOT a Guaranteed Global Product Registry:** The Catalog builds and maintains reusable Product identities from available evidence. It does not assume that every receipt line has a barcode, a standardized identifier, or enough information for immediate identification.
* **It is NOT a Source of Guaranteed Product Equivalence:** Similar descriptions, matching merchant SKUs, or branches belonging to the same corporate group do not, by themselves, prove that two purchase lines represent the same product.
* **It is NOT a Replacement for Source Documents:** Original purchase descriptions, quantities, prices, and transaction-location evidence are preserved as historical facts. Catalog normalization enriches identity; it does not rewrite the original purchase.

External product databases, web scraping, imported catalogs, and other enrichment sources may be considered in the future. Their availability and integration strategy remain open and are not prerequisites for the initial architecture.

---

## 🏗️ Architecture & Operational Principles

Smart Cart is engineered as a **Modular Monolith** based on DDD and explicit Bounded Context boundaries. Each context owns its domain rules and data. Cross-context communication takes place through opaque identifiers and application contracts, not direct dependencies on another context's internals or database foreign keys.

### 🧩 Core Bounded Contexts

1. **Purchase Context (`src/purchase-context`):** Owns purchase transactions and their historical facts. A `Purchase` is the aggregate root. Each `PurchaseItem` represents one specific receipt line and preserves its original description, merchant SKU/code when available, quantity, unit price, and line total. Purchase also preserves the transaction-time location snapshot when the source provides it.
2. **Catalog Context (`src/catalog-context`):** Owns Merchant and Product identities, current Merchant profile data, product identity resolution, merchant-specific product references, and `PurchaseItemProductAssociation`. Catalog generates and owns `ProductId`; it also owns the association between a Catalog Product and a Purchase-owned `PurchaseItemId`.
3. **Application Layer:** Orchestrates workflows and queries across contexts using explicit contracts. It does not make one context depend on another context's internal entities or persistence implementation.

### 🧩 Shared Kernel

The Shared Kernel contains a deliberately small set of concepts and
reference data shared by multiple Bounded Contexts. It is not a separate
business Bounded Context.

The initial shared reference data includes supported currency codes
(BRL, USD, EUR, GBP, and JPY). The Shared Kernel owns the currency
reference table; consuming contexts reference it instead of maintaining
independent currency lists.

The Shared Kernel must not become a general-purpose container for
unrelated utilities or concepts that are merely reused.

### 🔐 Identity & Ownership Rules

* **Purchase identity:** Purchase generates and owns `PurchaseId` and a stable `PurchaseItemId` for each receipt line.
* **Product identity:** Catalog generates and owns `ProductId` only when a product identity is resolved or a distinct Product is deliberately created.
* **Merchant identity:** A Merchant requires a non-empty name and a complete, valid 14-digit CNPJ for registration. The complete CNPJ uniquely identifies a specific merchant branch. The eight-digit CNPJ root may be derived at runtime to discover related branches; a separate `MerchantGroup` entity is not required.
* **Product matching:** Merchant SKU, CNPJ/CNPJ root, descriptions, brand, package size, and other available attributes are evidence for candidate discovery—not automatic proof of global product identity.
* **Deferred resolution:** A PurchaseItem may remain unresolved. Failure to find a candidate does not, by itself, prove that a new Product should be created.
* **Association ownership:** Catalog owns `PurchaseItemProductAssociation`, supporting lookup from `ProductId` to `PurchaseItemIds` and from `PurchaseItemId` to `ProductId`. PurchaseItem does not store ProductId.

### 🛡️ Core Business Invariants

* **Price Validation:** A registered purchase line must satisfy the domain's price rules; unit price must be greater than zero where the item and source semantics require a priced quantity.
* **Quantity Validation:** Quantity must be greater than zero, supporting both count-based and measured items.
* **Historical Immutability:** After registration, Purchase and PurchaseItem facts are immutable. Catalog identity resolution must not rewrite original descriptions, merchant references, quantities, prices, purchase dates, or transaction-location snapshots.
* **Association Separation:** Product association is Catalog-owned enrichment. Resolving or correcting an association must not mutate the historical PurchaseItem.
* **Evidence Provenance:** Catalog must retain sufficient provenance to explain identity associations and support their correction when necessary.

### 🌎 Merchant & Geographic Data

* **Current Merchant profile:** Catalog maintains the current known Merchant address and geographic attributes. CNPJ-matched ingestion may update the profile using valid, sufficiently current evidence.
* **Historical purchase location:** Purchase stores a snapshot of the location associated with the transaction, when available from the source document.
* **Different query purposes:** Nearby-merchant discovery uses the current Merchant profile in Catalog. Historical price searches and comparisons use the location snapshot stored on each Purchase.
* **No retroactive relocation:** Updating a Merchant's current address must never change the geographic location of an earlier Purchase.
* **Unknown data stays unknown:** Missing address fields or coordinates must not be fabricated. Coordinates retain provenance and are optional.

### 🔄 Ingestion Pipeline & Operational Sequence Flow

The following diagram shows the intended separation between purchase registration and product identity resolution. The purchase can be committed even when one or more receipt lines do not yet have a confirmed Product identity.

```text
 📱 Flutter Client       ⚙️ Application Layer       🛒 Purchase Context       📚 Catalog Context
        │                         │                         │                         │
        │ 1. Submit purchase data │                         │                         │
        │  (receipt / NFC-e facts)│                         │                         │
        │────────────────────────►│                         │                         │
        │                         │                         │                         │
        │                         │ 2. Resolve Merchant     │                         │
        │                         │    by CNPJ              │                         │
        │                         │──────────────────────────────────────────────────►│
        │                         │                         │                         │
        │                         │ 3. Find or create       │                         │
        │                         │    Merchant; refresh    │                         │
        │                         │    valid current data   │                         │
        │                         │◄──────────────────────────────────────────────────│
        │                         │                         │                         │
        │                         │ 4. Register Purchase    │                         │
        │                         │    using MerchantId     │                         │
        │                         │────────────────────────►│                         │
        │                         │                         │                         │
        │                         │                         │ 5. Create Purchase and  │
        │                         │                         │    PurchaseItems with   │
        │                         │                         │    stable PurchaseItemIds
        │                         │                         │                         │
        │                         │                         │ 6. Validate and persist │
        │                         │                         │    historical purchase  │
        │                         │                         │    facts                │
        │                         │                         │                         │
        │                         │ 7. Purchase registered  │                         │
        │◄────────────────────────│◄────────────────────────│                         │
        │                         │                         │                         │
        │              Later / independently                │                         │
        │                         │                         │                         │
        │                         │ 8. Submit unresolved    │                         │
        │                         │    references for       │                         │
        │                         │    identity resolution  │                         │
        │                         │──────────────────────────────────────────────────►│
        │                         │                         │                         │
        │                         │                         │                         │
        │                         │                         │                         │ 9. Evaluate available
        │                         │                         │                         │    evidence and
        │                         │                         │                         │    candidate Products
        │                         │                         │                         │
        │                         │                         │                         │ 10. Record accepted
        │                         │                         │                         │     association
        │                         │                         │                         │     PurchaseItemId ↔
        │                         │                         │                         │     ProductId
        │                         │                         │                         │
```

The diagram is conceptual: it does not prescribe a queue, worker, scheduler, or specific execution technology for Catalog identity-resolution processing. Those implementation details remain outside the decisions currently established by the ADRs.

---

## 🛠️ Technology Stack & Environment

The technology decisions currently recorded for Smart Cart are:

* **Backend Runtime:** [Node.js](https://nodejs.org) with TypeScript.
* **Backend Language:** [TypeScript](https://www.typescriptlang.org), used to support explicit contracts and strong boundaries between Bounded Contexts.
* **Frontend:** [Flutter](https://flutter.dev) with Dart, targeting a shared iOS and Android mobile codebase.
* **API Communication:** RESTful APIs with JSON contracts between the Flutter client and backend.
* **Relational Database:** PostgreSQL, as defined in ADR 009.
* **SQL Query Builder:** Kysely, restricted to Infrastructure adapters.
* **PostgreSQL Driver:** `pg`.
* **Database Schema Management:** Version-controlled SQL migrations are the authoritative schema change record. Shared Kernel migrations must run before context migrations that depend on them.
* **Test Runner:** [Vitest](https://vitest.dev), used as the unified test runner.
* **BDD Integration:** A Vitest Gherkin integration plugin maps `.feature` scenarios to TypeScript step definitions. The exact package and version must be verified when implementing the test harness.
* **Repository Strategy:** Domain/Application repository contracts remain technology-agnostic. Infrastructure adapters implement persistence using Kysely. Purchase and PurchaseItems must be persisted atomically. The in-memory repository remains an interim development/test aid.

See [ADR 003](./docs/adr/0003-technology-stack.md), [ADR 006](./docs/adr/0006-automated-bdd-test-harness.md), [ADR 007](./docs/adr/0007-infrastructure-environment-segregation.md), [ADR 009](./docs/adr/0009-type-safe-sql-query-builder-persistence-strategy.md), and [ADR 010](./docs/adr/0010-shared-kernel-currency-reference.md) for the decisions and their scope.

### 🧪 Verification Workflow

The intended local verification workflow uses Vitest as the unified runner for automated tests, including the Gherkin integration defined in ADR 006.

```bash
npm run test
```

For continuous execution during development, if the corresponding script is configured in the repository:

```bash
npm run test:watch
```

The exact scripts and runtime versions are determined by the repository's current `package.json` and tool-version configuration; this README does not establish versions that have not been approved in the ADRs.

---

## 📂 Repository Directory Tree

The repository follows a context-oriented structure, keeping business specifications, domain logic, application workflows, and infrastructure concerns organized within clearly defined boundaries.

```text
smart-cart/
│
├── .agent/                              # AI Team Handbooks & Operation Guides
│   ├── product_owner.md                 # Business rules, domain language, and PO guidelines
│   └── architect.md                     # Architecture principles, technical boundaries, and ADR guidelines
│
├── docs/                                # Project Documentation & Engineering Decisions
│   ├── adr/                             # Architecture Decision Records
│   │   ├── summary.md                    # Master ADR index and decision ledger
│   │   ├── 0001-context-separation.md   # Bounded Context isolation via Modular Monolith
│   │   ├── 0002-query-segregation.md    # Cross-context query orchestration strategy
│   │   ├── 0003-technology-stack.md     # Backend and frontend technology decisions
│   │   ├── 0004-product-identity-resolution.md # Product identity resolution and catalog evolution
│   │   └── ...
│   │
│   └── domain-data-mapping.md           # Domain entities, data ownership, and logical data relationships
│
├── src/                                 # Application Source Code
│   │
│   ├── apps/                            # Client Applications
│   │   └── smart_cart_mobile/           # Flutter/Dart cross-platform mobile application
│   │
│   ├── shared-kernel/                    # Small set of explicitly shared domain concepts and reference data
│   │   └── infrastructure/
│   │       ├── database/
│   │       │   ├── Database.ts                 # Defines the database schema for Kysely's static typing.
│   │       │   ├── KyselyDatabase.ts           # Configures the Kysely instance with the PostgreSQL dialect.
│   │       │   ├── PostgresConnection.ts       # Creates the PostgreSQL connection pool using DATABASE_URL.
│   │       │   └── run-migrations.ts           # Executes pending database migrations using Kysely's Migrator.
│   │       └── migrations/              # Shared reference-data migrations
│   │           ├── SqlMigrationProvider.ts     # Loads SQL migration files for Kysely's Migrator.
│   │           └── 001_shared_kernel_create_currencies.sql  # Creates and seeds the supported currencies table.
│   │
│   ├── purchase-context/                # Purchase Bounded Context
│   │   ├── specs/                       # Gherkin feature files defining purchase business behavior
│   │   ├── domain/                      # Purchase entities, value objects, and domain rules
│   │   ├── application/                 # Purchase use cases, application services, and DTO contracts
│   │   └── infrastructure/              # Purchase persistence adapters and external technical integrations
│   │       └── migrations/              # Purchase-owned SQL migrations
│   │           └── 002_purchase_create_purchases.sql
│   │
│   └── catalog-context/                 # Catalog Bounded Context
│       ├── specs/                       # Gherkin feature files defining catalog and identity-resolution behavior
│       ├── domain/                      # Product, Merchant, and association domain models and rules
│       ├── application/                 # Catalog use cases, identity resolution, and association workflows
│       └── infrastructure/              # Catalog persistence adapters and external technical integrations
│
├── mise.toml                           # Local development runtime and tool version configuration
├── package.json                         # Backend dependencies and development/test scripts
├── package-lock.json                    # Locked dependency tree for reproducible installations
├── tsconfig.json                        # TypeScript compiler configuration and strict type-checking rules
└── vitest.config.ts                     # Central Vitest configuration for automated tests and BDD integration
```

**Architectural Organization:**

- **Purchase Context:** Owns immutable purchase records, purchase items, and historical transaction facts.
- **Catalog Context:** Owns product and merchant identities, product identity resolution, and PurchaseItem-to-Product associations.
- **Application Layer:** Coordinates use cases and cross-context operations through explicit contracts, preserving bounded context isolation.
- **Specs:** Keep executable business behavior documented through Gherkin scenarios and automated tests.

---

## 🚀 Getting Started Locally

Follow the repository's configured toolchain to initialize the local development environment. Run the commands from the repository root.

### 1. Initialize the Environment Runtime

```bash
mise trust

mise install
```

### 2. Install Dependencies

```bash
npm ci
```

### 3. Configure the Database

Smart Cart uses PostgreSQL as its relational database.

Create a local .env file based on .env.example and configure the database connection:

```bash
DATABASE_URL=postgresql://smart_cart_app:<PASSWORD>@127.0.0.1:5434/smart_cart_dev
```

The PostgreSQL database and application role must exist before running migrations.

### 4. Run Database Migrations

```bash
npm run db:migrate
```

> **Note:** The repository's `mise.toml`, `package.json`, and lockfile are the source of truth for exact versions and available commands. SQL migration files are the authoritative database schema definition. The migration runner uses Kysely to discover, order, execute, and track migrations. Shared Kernel migrations must run before context migrations that depend on them. Migration filenames use a zero-padded numeric prefix to establish their order.

### 5. Run Automated Tests

```bash
npm test
```

For continuous execution during development:

```bash
npm run test:watch
```

### 6. Verify TypeScript

```bash
npm run typecheck
```

---

## 📚 Architecture Decision Records

The architectural decisions are maintained as a sequential, reviewable record:

| ADR | Decision |
|---|---|
| [0001](./docs/adr/0001-context-separation.md) | Context Separation via Isolated Modules |
| [0002](./docs/adr/0002-query-segregation.md) | Query Segregation for Cross-Context Searches |
| [0003](./docs/adr/0003-technology-stack.md) | Technology Stack Selection |
| [0004](./docs/adr/0004-product-identity-resolution.md) | Deferred Product Identity Resolution |
| [0005](./docs/adr/0005-merchant-identity-via-cnpj.md) | Merchant Identity via CNPJ and Current Address |
| [0006](./docs/adr/0006-automated-bdd-test-harness.md) | Automated BDD Test Harness via Vitest Plugin |
| [0007](./docs/adr/0007-infrastructure-environment-segregation.md) | Infrastructure Environment Segregation |
| [0008](./docs/adr/0008-purchase-item-product-association.md) | PurchaseItem–Product Association Ownership |
| [0009](./docs/adr/0009-type-safe-sql-query-builder-persistence-strategy.md) | Type-Safe SQL Query Builder and Persistence Strategy (Kysely) |
| [0010](./docs/adr/0010-shared-kernel-currency-reference.md) | Shared Kernel Currency Reference Data |
| [0011](./docs/adr/0011-rest-api-framework-selection-hono.md) | REST API Framework Selection (Hono) |
| [0012](./docs/adr/0012-authentication-and-session-management-strategy.md) | Authentication and Session Management Strategy |

For the detailed domain-to-persistence mapping, see [`docs/domain-data-mapping.md`](./docs/domain-data-mapping.md).
