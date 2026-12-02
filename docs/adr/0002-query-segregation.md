# ADR 002: Query Segregation for Cross-Context Searches (Products & Merchants)

## Status
Approved

## Context
Smart Cart needs both product-centric and purchase-centric capabilities:

1. Search a Product and display its observed price history across purchases.
2. Open a Purchase or PurchaseItem and compare the paid price with observations of the same product in a comparable date and geographic range.
3. Search historical transactions by merchant identity or merchant attributes.

Product and Merchant master data and identity associations belong to the `Catalog Context`. Transaction facts and prices belong to the `Purchase Context`. Product identity may remain unresolved after a purchase is registered. Traditional cross-context database joins remain prohibited.

## Decision
We will use an evolutionary query strategy:

### 1. Initial Phase (MVP): Application-Layer Orchestration

The application layer coordinates queries through public context contracts.

* **Product-centric history:**
  1. Ask Catalog for the `PurchaseItemId` values associated with a `ProductId`.
  2. Ask Purchase for those purchase items and their parent purchase facts.
  3. Compose the response, including price, quantity, purchase date, and merchant reference.
  4. Ask Catalog for merchant display/geographic data when needed.

* **Purchase-centric comparison:**
  1. Load the target `PurchaseItem` and its `Purchase` metadata from Purchase.
  2. Ask Catalog to resolve the `PurchaseItemId` to a `ProductId`.
  3. Ask Catalog for other `PurchaseItemId` values associated with that `ProductId`.
  4. Ask Purchase for the corresponding historical observations.
  5. Filter or group observations by comparison date window and geographic scope, using the geographic snapshot stored on each Purchase, not the Merchant's current Catalog address.
  6. Calculate comparable unit prices and present the coverage and comparison basis.

* **Merchant search:** Query Catalog to resolve merchant criteria to `MerchantId` values, then retrieve matching purchase headers from Purchase.

* **Unresolved lines:** Purchase lines without an associated `ProductId` remain part of the historical ledger. They must not be silently treated as confirmed matches for a global product search. They may be exposed through a separate unresolved-items workflow.

### 2. Future Phase: Read-Model Projection

If measured query performance, data volume, or user experience requires it, introduce an asynchronously maintained read model combining the necessary purchase facts and catalog associations. This projection is a query optimization and must not become the source of truth for Purchase or Catalog domain records, nor create direct domain dependencies between contexts.

### 3. Historical-value preservation

Query results preserve historical values recorded at purchase time. Catalog normalization or identity decisions must not overwrite the original receipt description, transaction location, or transaction values.

## Comparison semantics

A price comparison must account for:
- **Product identity:** only resolved instances of the same Catalog Product are confirmed comparable products.
- **Quantity and unit:** package size, quantity, and unit of measure must be comparable or normalized before comparing unit prices.
- **Date:** observations must fall within the declared comparison date window.
- **Geography:** use the geographic snapshot stored on each Purchase, never the Merchant's current Catalog address, to locate historical observations.
- **Benchmark and coverage:** a potential-savings figure must state its benchmark (for example, lowest observed comparable price or regional average), date window, and available sample coverage. It must not imply that an unobserved merchant offered a price.

Unresolved PurchaseItems cannot be treated as confirmed instances of a Product. They may be omitted from same-product comparisons or shown as unresolved; the application must not infer identity solely from similar text.

## Observable Evolutionary Thresholds

Retain application-layer orchestration until measured production behavior demonstrates a need for a projection. The following thresholds are initial engineering indicators, not domain invariants:

* **Query latency:** Cross-context composition exceeds **350 ms** for a single historical search profile under normal execution loads.
* **Volume scale:** A single user's ledger exceeds **5,000 individual line rows**, or the global database crosses **1,000,000 recorded items**.
* **Compute cost:** Batch identity-resolution queries begin to saturate more than **30% of database CPU limits** during normal consumer peak hours.

These thresholds may be revised using production measurements.

## Geographic query source

- **Current nearby-merchant discovery** uses the current Merchant geographic profile from Catalog.
- **Historical price searches and comparisons** use the immutable transaction-location snapshot stored on each Purchase.
- **Merchant relocation** never moves old Purchase observations to the new address.

## Consequences

* **Positive:** Keeps the MVP lightweight and preserves context isolation.
* **Positive:** Supports both Product-centric history and Purchase-centric comparison without changing domain ownership.
* **Positive:** Makes the distinction between confirmed product history and unresolved purchase lines explicit.
* **Negative:** Product searches may initially omit unresolved lines unless a separate unresolved-items workflow is requested.
* **Negative:** Multi-step retrieval is required until a read model becomes justified.
