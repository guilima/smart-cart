# ADR 001: Context Separation via Isolated Modules

## Status
Approved

## Context
Smart Cart records grocery purchases as immutable historical events and uses catalog data to support product and merchant discovery, product-centric price histories, and purchase-centric price comparisons.

The `Purchase Context` must remain independent from the rules used to create, identify, and consolidate products in the `Catalog Context`. Importing a receipt must not depend on successfully identifying every product in its lines. Product identity resolution may require a separate, more expensive processing stage.

## Decision
We will adopt a **Modular Monolith** based on DDD:

1. **Bounded Context isolation:** Code will be divided into independent Bounded Contexts (`purchase-context` and `catalog-context`), each with its own Domain, Application, and Infrastructure layers.
2. **Purchase ownership:** The `Purchase Context` owns purchase events and their historical line-item facts, including the original extracted product description and merchant-provided SKU/code when available, quantity, unit price, and line total.
3. **Deferred product identity:** Receipt ingestion does not require a `ProductId`. A purchase line may be recorded before its product identity has been resolved.
4. **Catalog ownership:** The `Catalog Context` owns merchants, products, merchant-specific product references, product identity resolution, and the `PurchaseItemProductAssociation`.
5. **Identity resolution:** Product identity resolution determines whether a purchase-derived merchant reference corresponds to an existing Catalog Product or represents a distinct product. The resulting association uses the Catalog-owned internal `ProductId`.
6. **Cross-context communication:** Contexts communicate through opaque identifiers and explicit application contracts. The `Purchase Context` must not depend on Catalog internal data structures, persistence, or matching rules.
7. **Persistence boundaries:** There are no database-level foreign keys across bounded-context boundaries. This does not prohibit logical relationships represented by identifiers and contracts.

## Historical immutability
After registration, Purchase and PurchaseItem historical facts are immutable: original extracted description, merchant reference, transaction date, quantity, unit price, line total, and transaction-location snapshot cannot be rewritten by catalog matching. Catalog identity resolution is separate enrichment and must not mutate those facts. Corrections to proven source/extraction errors require an explicit, auditable correction process.

## Bounded Context Map (Logical Layout)

The diagram shows ownership and logical references. It does not represent database foreign keys or direct access to another context's persistence.

```text
                   CATALOG CONTEXT
  ┌─────────────────────────────────────────────────────────┐
  │                                                         │
  │  ┌────────────────────┐       ┌──────────────────────┐  │
  │  │ Merchant           │       │ Product              │  │
  │  │ - full CNPJ        │       │ - ProductId          │  │
  │  │ - current address  │       │ - catalog attributes │  │
  │  └────────────────────┘       └──────────┬───────────┘  │
  │                                          │              │
  │  ┌───────────────────────────────────────▼───────────┐  │
  │  │ Product Identity Resolution                       │  │
  │  │ Merchant references, SKU, description, evidence   │  │
  │  └───────────────────────────────────────┬───────────┘  │
  │                                          │              │
  │  ┌───────────────────────────────────────▼───────────┐  │
  │  │ PurchaseItemProductAssociation                    │  │
  │  │ - PurchaseItemId (opaque external identifier)     │  │
  │  │ - ProductId (Catalog-owned identifier)            │  │
  │  └───────────────────────────────────────────────────┘  │
  │                                                         │
  └───────────────────────────┬─────────────────────────────┘
                              │ IDs / application contracts
                              │
                              ▼
                    PURCHASE CONTEXT
  ┌─────────────────────────────────────────────────────────┐
  │                                                         │
  │  ┌───────────────────────────────────────────────────┐  │
  │  │ Purchase (Aggregate Root)                         │  │
  │  │ - PurchaseId                                      │  │
  │  │ - MerchantId (opaque Catalog identifier)          │  │
  │  │ - transaction date                                │  │
  │  │ - purchase_location_* historical snapshot         │  │
  │  └──────────────────────────────┬────────────────────┘  │
  │                                 │                       │
  │                  ┌──────────────▼───────────────────┐   │
  │                  │ PurchaseItem                     │   │
  │                  │ - PurchaseItemId                 │   │
  │                  │ - original description           │   │
  │                  │ - merchant SKU, when available   │   │
  │                  │ - quantity and historical prices │   │
  │                  └──────────────────────────────────┘   │
  │                                                         │
  └─────────────────────────────────────────────────────────┘

  Cross-context association:
  Catalog maps PurchaseItemId <──> ProductId.
  Purchase does not generate ProductId or store this association.
```

### Ownership and relationship notes

- **Purchase** owns the historical transaction facts and the location snapshot associated with that transaction.
- **PurchaseItem** owns its stable `PurchaseItemId` and the original receipt-line facts.
- **Catalog** owns `ProductId`, product identity resolution, and `PurchaseItemProductAssociation`.
- **Opaque identifiers:** `MerchantId` and `PurchaseItemId` are opaque identifiers when referenced outside their owning context.
- **Bidirectional lookup:** The association supports `ProductId -> PurchaseItemIds` for product-centric price history and `PurchaseItemId -> ProductId` for purchase-centric comparison.
- **No direct coupling:** Arrows represent logical communication through IDs/contracts, not direct module imports or cross-context database foreign keys.

## Consequences

* **Positive:** Receipt ingestion can complete without waiting for product matching; historical facts are preserved.
* **Positive:** Product identity resolution can evolve independently and may use additional processing strategies as evidence and data grow.
* **Positive:** Catalog can enrich product identity without mutating Purchase or PurchaseItem facts.
* **Negative:** Product-based historical queries must account for purchase lines whose product identity has not yet been resolved.
* **Negative:** Cross-context association and query composition require explicit application-level orchestration or read models.
