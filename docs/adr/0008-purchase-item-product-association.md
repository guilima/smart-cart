# ADR 008: PurchaseItem–Product Association Ownership

## Status
Approved

## Context

Smart Cart needs to support two complementary queries:

- Starting from a Product, retrieve all historical PurchaseItems that represent that product and build its price history.
- Starting from a PurchaseItem, identify its Product and compare the paid price with other observations of the same product, date, and geographic area.

PurchaseItem and Product have different lifecycles and are owned by different Bounded Contexts. PurchaseItem is a historical receipt line and must remain immutable after registration. Product identity may be resolved later.

## Decision

The `Catalog Context` owns the association between `PurchaseItemId` and `ProductId`, represented conceptually as `PurchaseItemProductAssociation`.

```ts
interface PurchaseItemProductAssociation {
  purchaseItemId: PurchaseItemId;
  productId: ProductId;
  resolvedAt: Date;
}
```

1. **PurchaseItem identity:** The `Purchase Context` generates and owns a stable `PurchaseItemId` for every receipt line.
2. **Product identity:** The `Catalog Context` generates and owns `ProductId`.
3. **Association ownership:** Catalog records an association only after its product identity-resolution policy accepts the match.
4. **Unresolved references:** An unresolved or ambiguous PurchaseItem has no confirmed Product association and remains eligible for subsequent resolution.
5. **Bidirectional lookup:** The association supports both lookup directions:
   - `ProductId -> PurchaseItemIds` for product-centric price history.
   - `PurchaseItemId -> ProductId` for purchase-centric comparison.
6. **Context isolation:** The association is a Catalog-owned logical relationship. It may store `PurchaseItemId` as an opaque external identifier, without creating a database foreign key into the Purchase Context.
7. **Historical immutability:** The Purchase Context does not need to store or generate `ProductId`. Historical PurchaseItems are not mutated when product identity is resolved.
8. **Association correction:** If a previously resolved association needs correction or reassignment, the change is handled within Catalog's association lifecycle and must not rewrite the original PurchaseItem facts.

### Cross-Context Query Orchestration

The Application Layer orchestrates the calls between contexts:

- **Product-centric history:** Catalog returns associated PurchaseItemIds; Purchase retrieves the corresponding historical observations.
- **Purchase-centric comparison:** Purchase returns the target PurchaseItem and purchase metadata; Catalog resolves its ProductId and returns comparable PurchaseItemIds; Purchase retrieves the corresponding observations.

## Consequences

* **Positive:** Strict Purchase and PurchaseItem historical immutability is preserved.
* **Positive:** Product identity can be resolved asynchronously or in a later workflow without changing the purchase-ingestion contract.
* **Positive:** Both product-centric and purchase-centric queries are supported without duplicating ProductId in PurchaseItem.
* **Positive:** Catalog retains ownership of product identity and its associations, preserving Bounded Context isolation.
* **Negative:** Catalog stores references to Purchase-owned identifiers, so the PurchaseItemId contract and lifecycle must remain stable.
* **Negative:** Cross-context queries require application-layer orchestration or a future read model.
* **Negative:** Association corrections require an auditable process to preserve the history and explain previous identity decisions.

## Open Design Questions

The following questions remain open and are not settled by this ADR:

* Should association corrections retain previous association versions or an explicit history of changes?
* What audit information must be retained for association creation, correction, and reassignment?
* How should query results represent PurchaseItems that have not yet received a confirmed Product association?