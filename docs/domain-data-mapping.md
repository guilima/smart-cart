# Domain to Data Mapping

## 1. Context Separation
Each bounded context owns its business data and persistence model.

Relationships between business entities owned by different bounded contexts must not be enforced through database foreign keys. These relationships use opaque identifiers and application-level contracts, preserving the independence of each context.

The Shared Kernel is an explicit exception for shared reference data. Bounded contexts may reference Shared Kernel tables through database foreign keys when appropriate. For example, Purchase may reference `currencies.code` to ensure that persisted currency codes belong to the supported set.

This exception applies only to shared reference data owned by the Shared Kernel. It does not allow direct foreign key relationships between Purchase and Catalog business tables.

## 2. Shared Kernel

### `currencies`

| Column | Type | Key | Description |
|---|---|---|---|
| `code` | VARCHAR(3) | PK | Supported currency code |

The initial supported currency codes are BRL, USD, EUR, GBP, and JPY.
The table is maintained by the Shared Kernel and referenced by contexts
that persist monetary values.

The database validates the three-uppercase-letter format and restricts
references to codes registered in this table. The initial list represents
the currencies supported by Smart Cart; it is not the complete ISO 4217
catalog.

## 3. Catalog Context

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

## 4. Purchase Context

### `purchases`

| Column | Type | Key | Description |
|---|---|---|---|
| `id` | UUID | PK | PurchaseId |
| `user_id` | UUID | | Owner identifier |
| `merchant_id` | UUID | | Opaque Catalog MerchantId |
| `purchase_date` | TIMESTAMPTZ | | Transaction date/time |
| `created_at` | TIMESTAMPTZ | | Time the Purchase record was created in the system |
| `total_amount` | DECIMAL(10,2) | CHECK >= 0 | Total amount reported by the purchase source document |
| `currency` | VARCHAR(3) | FK -> currencies.code | Currency of the purchase total |
| `status` | VARCHAR(50) | CHECK | Processing/registration state: Draft or Registered |
| `source` | VARCHAR(50) | CHECK | Registration channel: NFC_E, WEBSITE, or MANUAL |
| `street` | TEXT | | Historical transaction location |
| `number` | TEXT | | Historical transaction location |
| `complement` | TEXT | | Historical transaction location |
| `district` | TEXT | | Historical transaction location |
| `city` | TEXT | | Historical transaction location |
| `state` | TEXT | | Historical transaction location |
| `postal_code` | TEXT | | Historical transaction location |
| `country` | TEXT | | Historical transaction location |

The address fields (street, number, complement, district, city, state, postal_code, and country) represent a deliberate, immutable snapshot of the location stated or associated with the transaction, preferably extracted from the NFC-e when available. They are independent of the current Merchant profile in Catalog and are authoritative for historical geographic price analysis. Updating the Merchant address must never update this historical snapshot. Unknown fields remain null and must not be inferred. Historical location corrections require an explicit, auditable process.

### `purchase_items`
| Column | Type | Key | Description |
|---|---|---|---|
| `id` | UUID | PK | PurchaseItemId, unique per receipt line |
| `purchase_id` | UUID | FK -> purchases.id | Parent Purchase; ON DELETE CASCADE |
| `original_description` | VARCHAR(255) | NOT NULL | Source description preserved as imported |
| `merchant_sku` | VARCHAR(100) | | Merchant-specific item code, when present |
| `quantity` | DECIMAL(10,3) | CHECK > 0 | Purchased quantity |
| `quantity_unit` | VARCHAR(20) | CHECK | Unit of measurement (UNIT, KG, G, L, ML) |
| `unit_price` | DECIMAL(10,2) | CHECK > 0 | Unit price paid |
| `unit_price_currency` | VARCHAR(3) | FK -> currencies.code | Currency of unit price |
| `total_price` | DECIMAL(10,2) | CHECK >= 0 | Total price paid |
| `total_price_currency` | VARCHAR(3) | FK -> currencies.code | Currency of line total |

`purchase_items` does not need a `product_id` column under ADR 008. Product identity is obtained through Catalog's association contract.

## 5. Cross-context query orchestration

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

## 6. Immutability
After registration, Purchase and PurchaseItem historical facts are locked. Catalog association records are separate enrichment and do not modify the source transaction. Corrections to receipt facts follow the project's explicit correction/reversal policy; identity association corrections follow Catalog's association audit policy.
