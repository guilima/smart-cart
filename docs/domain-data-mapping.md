# Domain to Data Mapping

## 1. Context Separation
Physical persistence is separated by bounded context. Cross-context relationships use opaque identifiers and application contracts, not database foreign keys across context boundaries.

## 2. Catalog Context

### `products`
| Column | Type | Key | Description |
|---|---|---|---|
| `id` | VARCHAR(64) | PK | Catalog-owned ProductId (UUIDv4) |
| `name` | VARCHAR(255) | | Catalog product name |
| `brand` | VARCHAR(100) | | Brand, when known |
| `package_description` | VARCHAR(255) | | Package/size description, when known |
| `unit_of_measure` | VARCHAR(50) | | Comparable unit, when known |

A global barcode is optional evidence when actually present and reliable. It is not a mandatory identity key for receipt ingestion.

### `merchants` (current profile)

| Column | Type | Key | Description |
|---|---|---|---|
| `id` | VARCHAR(64) | PK | Catalog-owned MerchantId |
| `cnpj` | VARCHAR(14) | UNIQUE, NOT NULL | Complete branch CNPJ, digits only |
| `name` | VARCHAR(255) | NOT NULL | Legal or public-facing name |
| `street` | VARCHAR(255) | | Current known street/address |
| `number` | VARCHAR(30) | | Current known address number |
| `complement` | VARCHAR(100) | | Optional current complement |
| `district` | VARCHAR(100) | | Current known neighborhood |
| `city` | VARCHAR(100) | | Current known city |
| `state` | CHAR(2) | | Current known state/UF |
| `postal_code` | VARCHAR(8) | | Current known CEP, digits only |
| `country` | VARCHAR(2) | | Country code, when applicable |
| `latitude` | DECIMAL(10,7) | | Optional current geocoded latitude |
| `longitude` | DECIMAL(10,7) | | Optional current geocoded longitude |
| `address_source` | VARCHAR(50) | | Provenance of current address evidence |
| `address_observed_at` | TIMESTAMP | | Date/time the source evidence describes or was observed |

CNPJ root is derived from the complete CNPJ and is not stored as a separate merchant identity field. These address fields represent the current known Merchant profile; they are not a temporal address-history table. On CNPJ match, Catalog may upsert valid, sufficiently current evidence. Do not overwrite known values with null, blank, malformed, or lower-confidence data. Delayed imports must not roll the current profile back to an older address. Coordinates must retain provenance and must not be represented as verified if merely estimated.

### `purchase_item_product_associations`
| Column | Type | Key | Description |
|---|---|---|---|
| `purchase_item_id` | VARCHAR(64) | PK/UNIQUE | Opaque PurchaseItemId issued by Purchase |
| `product_id` | VARCHAR(64) | INDEX | Catalog-owned ProductId |
| `resolved_at` | TIMESTAMP | | Time the association was accepted |

The initial model allows one current confirmed Product association per PurchaseItem. A future audited reassignment/history model may replace this if the business requires multiple resolution versions. The association table has no cross-context foreign key to Purchase.

## 3. Purchase Context

### `purchases`

| Column | Type | Key | Description |
|---|---|---|---|
| `id` | VARCHAR(64) | PK | PurchaseId |
| `user_id` | VARCHAR(64) | | Owner identifier |
| `merchant_id` | VARCHAR(64) | | Opaque Catalog MerchantId |
| `purchase_date` | TIMESTAMP | | Transaction date/time |
| `total_amount` | DECIMAL(10,2) | | Total amount reported by the purchase source document |
| `status` | VARCHAR(50) | | Processing/registration state |
| `source` | VARCHAR(50) | | Registration channel through which the Purchase was captured, e.g. NFC-e, website, manual. |
| `street` | VARCHAR(255) | | Historical transaction location |
| `number` | VARCHAR(30) | | Historical transaction location |
| `complement` | VARCHAR(100) | | Historical transaction location |
| `district` | VARCHAR(100) | | Historical transaction location |
| `city` | VARCHAR(100) | | Historical transaction location |
| `state` | CHAR(2) | | Historical transaction location |
| `postal_code` | VARCHAR(8) | | Historical transaction location |
| `country` | VARCHAR(2) | | Historical transaction location |
| `created_at` | TIMESTAMP | | Time the Purchase record was created in the system |

The address fields (street, number, complement, district, city, state, postal_code, and country) represent a deliberate, immutable snapshot of the location stated or associated with the transaction, preferably extracted from the NFC-e when available. They are independent of the current Merchant profile in Catalog and are authoritative for historical geographic price analysis. Updating the Merchant address must never update this historical snapshot. Unknown fields remain null and must not be inferred. Historical location corrections require an explicit, auditable process.

### `purchase_items`
| Column | Type | Key | Description |
|---|---|---|---|
| `id` | VARCHAR(64) | PK | PurchaseItemId, unique per receipt line |
| `purchase_id` | VARCHAR(64) | FK | Parent Purchase |
| `original_description` | VARCHAR(255) | | Source description preserved as imported |
| `merchant_sku` | VARCHAR(100) | | Merchant-specific item code, when present |
| `quantity` | DECIMAL(10,3) | | Purchased quantity |
| `quantity_unit` | VARCHAR(20)| | Unit of measurement (UNIT, KG, G, L, ML) |
| `unit_price` | DECIMAL(10,2) | | Unit price paid |
| `total_price` | DECIMAL(10,2) | | Total price paid |

`purchase_items` does not need a `product_id` column under ADR 008. Product identity is obtained through Catalog's association contract.

## 4. Cross-context query orchestration

### Product-centric history
1. Catalog resolves ProductId to associated PurchaseItemIds.
2. Purchase retrieves those items and parent purchase facts.
3. Application composes the history and obtains merchant display data from Catalog as needed.

### Purchase-centric comparison
1. Purchase retrieves the target item and purchase date/location snapshot.
2. Catalog resolves PurchaseItemId to ProductId.
3. Catalog returns other PurchaseItemIds associated with that ProductId.
4. Purchase retrieves observations.
5. Application filters by date and geographic scope and normalizes comparable units.

## 5. Immutability
After registration, Purchase and PurchaseItem historical facts are locked. Catalog association records are separate enrichment and do not modify the source transaction. Corrections to receipt facts follow the project's explicit correction/reversal policy; identity association corrections follow Catalog's association audit policy.
