# ADR 005: Merchant Identity via CNPJ and Current Address Upsert

## Status
Approved

## Context
Smart Cart needs to identify the exact merchant branch and preserve the geographic context of each purchase. Legal names and trade names are not reliable unique identifiers. The complete CNPJ identifies a branch, while its address may change over time.

The Merchant record in Catalog represents the branch's current known registration/profile data. A Purchase represents a historical transaction and must retain the location associated with that transaction. A change to the current Merchant address must never rewrite the location of an earlier Purchase.

## Decision

### Merchant identity

1. **Full CNPJ uniqueness:** Catalog identifies a Merchant branch by its complete 14-digit CNPJ (digits only), enforced as unique.
2. **Required merchant name:** A Merchant must have a non-empty name to be registered in Catalog. The name represents the merchant's commercial identification and must not be treated as a unique identifier.
3. **Branch identity:** Each complete CNPJ represents a distinct branch/merchant identity for price comparison, even when branches share the same eight-digit CNPJ root.
4. **Derived CNPJ root:** The eight-digit CNPJ root may be derived at runtime to discover branches belonging to the same corporate root. It is not stored as a separate identity field.
5. **No MerchantGroup requirement:** This decision does not introduce or require a `MerchantGroup` entity.

### Current Merchant profile

1. **Current profile ownership:** Catalog stores the Merchant's current known address and geographic attributes as part of the Merchant profile.
2. **On-ingestion resolution:** During NFC-e processing, the extracted complete CNPJ is used to find or create the Merchant.
3. **Upsert behavior:** If the CNPJ already exists, Catalog performs an upsert of available, valid Merchant data. If it does not exist, Catalog creates the Merchant only when both the required merchant name and complete CNPJ are available and valid. Optional profile attributes, such as address and geographic information, may be absent at registration time.
4. **Non-destructive updates:** An upsert must not replace known values with null, blank, malformed, or lower-confidence values.
5. **Temporal evidence:** The transaction date and evidence provenance/quality must be considered when deciding whether incoming address data is sufficiently current to update the current Merchant profile. A delayed import of an older receipt must not roll the current profile back to an older address.
6. **No temporal address history requirement:** Catalog does not maintain a `MerchantAddressHistory` entity as a requirement of this decision. Merchant address fields represent the current known profile.
7. **Profile limitation:** The current Merchant address is an operational profile, not a guarantee that the branch has always been at that address or that it is independently verified as the legally current address.

### Current Merchant geographic data

The Merchant profile should support, at minimum:

- **State (UF).**
- **City.**
- **ZIP/postal code (CEP).**
- **Street/address.**
- **Address number and complement**, when available.
- **District/neighborhood**, when available.
- **Country**, where needed for unambiguous address interpretation.
- **Latitude and longitude**, when geocoding is available.

Represent address components in structured fields where possible rather than only as one opaque text value. Geocoded coordinates must retain provenance and should not be presented as verified when they are only estimated from an address.

### Purchase-time location

1. **Purchase ownership:** The Purchase Context owns and preserves the geographic location associated with each transaction.
2. **Historical snapshot:** When available, the location is extracted from the NFC-e and stored as a historical snapshot on the Purchase (street, number, complement, district, city, state, CEP, country, and optional latitude/longitude).
3. **Immutability:** The snapshot is immutable with the historical purchase facts after registration, subject only to an explicit, auditable correction process for proven extraction or source-data errors.
4. **No retroactive propagation:** Updating the current Merchant profile in Catalog must not update or replace the location stored on any existing Purchase.
5. **Unknown source fields:** If the source document does not provide a field, it remains unknown/null; the system must not fabricate it.
6. **Provenance:** The snapshot represents the location stated or associated with that transaction's source document. It should retain provenance where practical and must not be presented as independently verified geolocation unless verification has occurred.
7. **Coordinate semantics:** If coordinates are stored on Purchase, they must represent the historical transaction location. They must not be copied automatically from the current Merchant coordinates.

## Geographic query semantics

- **Current nearby-merchant discovery** uses the current geographic profile in Catalog.
- **Historical price searches and comparisons** use the geographic snapshot stored on each Purchase.
- **Merchant relocation** does not move historical purchases to the new address.
- **Geographic scope** may be expressed by city, state, CEP, neighborhood, or radius when reliable coordinates are available.

## Consequences

* **Positive:** Each purchase remains tied to the exact establishment, supporting branch-level historical price comparisons.
* **Positive:** A Merchant's current address can be refreshed automatically when new reliable CNPJ-matched transaction data is processed.
* **Positive:** Old purchases remain useful for historical regional price analysis even after a branch relocates or closes.
* **Positive:** Catalog does not need a `MerchantAddressHistory` entity as a prerequisite for this capability.
* **Negative:** Delayed imports and conflicting address evidence require a deterministic update policy and provenance.
* **Positive:** Every registered Merchant has the minimum required identity data: a non-empty name and a complete, unique 14-digit CNPJ.
* **Negative:** Merchant registration must be rejected when the required name or complete CNPJ is missing or invalid, even when other source metadata is available.
