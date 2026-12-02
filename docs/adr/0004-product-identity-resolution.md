# ADR 004: Deferred Product Identity Resolution

## Status
Approved

## Context
Purchase documents such as NFC-e contain line descriptions and may contain merchant-specific item codes. They do not guarantee that every line has a reliable global EAN/GTIN. Different merchants may describe the same physical product differently, and similar descriptions or codes may also refer to different products.

The primary purpose of Catalog is to establish reusable Product identities for cross-merchant price history. Prematurely creating or linking Products during receipt ingestion risks polluting the catalog and creating false equivalences.

The system must preserve receipt facts first and resolve global product identity separately, using accumulated evidence and potentially more than one processing strategy.

## Decision

Product identity resolution is **deferred** and separated from initial purchase ingestion.

1. **Deferred resolution:** Receipt ingestion records the purchase and its line items without requiring a `ProductId`. It preserves the original description and merchant SKU/code when present.
2. **Internal identity:** `ProductId` is an internal Smart Cart identifier generated and owned by Catalog (UUID v4 is the selected identifier format). It is not derived from the receipt description or merchant SKU.
3. **Meaning of identity resolution:** The process determines whether a merchant-specific reference corresponds to an existing Catalog Product or should be represented by a distinct Product. The resulting identity is represented by the corresponding `ProductId`.
4. **Merchant-specific reference:** Catalog maintains a reference associated with the originating `MerchantId`, containing the merchant SKU when available and the original and/or normalized description. A reference may remain unresolved until sufficient evidence exists.
5. **Separate processing:** Product identity resolution runs independently from purchase registration. It may process accumulated unresolved references and perform more expensive normalization, comparison, and other identification operations using available evidence. Additional identification sources, such as external product databases or imported catalogs, may be introduced as future enhancements.
6. **Evidence for candidate identification:** Candidate discovery may use, among other evidence:
   * **Same full CNPJ / same MerchantId and same merchant SKU.**
   * **Same CNPJ root and same merchant SKU.**
   * **Same CNPJ root with a sufficiently similar description.**
   * **References from other merchants** with similar descriptions and any other available product attributes.
7. **CNPJ root derivation:** When useful, the first eight digits of the normalized full CNPJ may be derived at runtime to identify establishments sharing the same CNPJ root. The root is not stored as a separate field.
8. **No required MerchantGroup entity:** The domain model does not require a `MerchantGroup` entity. Relationships or similarities between merchants may be evaluated by identity-resolution code at runtime using CNPJ and other available evidence. This does not assert that establishments sharing a CNPJ root necessarily share SKU semantics, assortment, or product catalogs.
9. **Evidence, not guarantees:** CNPJ, CNPJ root, SKU, and description are evidence for identifying a product, not absolute guarantees. Matching must consider available descriptive attributes such as brand, package size, unit, weight, volume, flavor, and variant when available.
10. **Inconclusive cases:** A doubtful or inconclusive match must not be forced. It remains available for subsequent processing using other identification strategies, additional evidence, or review. The process must support evolution beyond a single comparison rule.
11. **Product creation and association:** When evidence supports an existing identity, the reference is associated with that existing `ProductId`. When evidence supports a distinct product, Catalog may create a new Product with its own `ProductId`. Failure to find a match by itself is not sufficient proof that the item is a new product. The association between `PurchaseItemId` and `ProductId` is owned by Catalog as defined in ADR 008.
12. **Historical preservation:** Original purchase descriptions, merchant SKUs, quantities, prices, and transaction-location snapshots remain historical facts. Catalog normalization and identity decisions must not overwrite those source values.

## Consequences

* **Positive:** Purchases can be registered without waiting for expensive identity resolution.
* **Positive:** The identity-resolution mechanism can evolve from deterministic rules to additional strategies without changing the purchase-ingestion contract.
* **Positive:** Merchant-specific SKUs and merchant relationships help narrow candidate searches without being mistaken for global product identifiers.
* **Negative:** Product-based price comparison depends on the progress and quality of the identity-resolution process.
* **Negative:** Some references will remain unresolved when available evidence is ambiguous or insufficient.
* **Negative:** Catalog must retain sufficient provenance to explain and, when necessary, correct identity associations.

## Open Design Questions

The following questions remain open and are not settled by this ADR:

* What evidence combinations and confidence thresholds are sufficient for automatic association, particularly when no standardized product identifier is available?
* Which product attributes can reliably be extracted from the NFC-e source in the actual ingestion flow?
* Which additional identification sources should be considered, such as external product databases, web scraping, or imported catalogs?
* Which additional processing strategies should be attempted for inconclusive matches?
* Will ambiguous cases require manual review, additional evidence, repeated batch processing, or a combination?
* What is the correction and audit strategy if two Product identities are later found to be duplicates?
