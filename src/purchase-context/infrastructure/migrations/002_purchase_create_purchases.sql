-- Purchases
CREATE TABLE purchases (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    merchant_id UUID NOT NULL,

    purchase_date TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,

    total_amount DECIMAL(10, 2) NOT NULL
        CHECK (total_amount >= 0),

    currency VARCHAR(3) NOT NULL
        REFERENCES currencies (code),

    status VARCHAR(50) NOT NULL
        CHECK (status IN ('Draft', 'Registered')),

    source VARCHAR(50) NOT NULL
        CHECK (source IN ('NFC_E', 'WEBSITE', 'MANUAL')),

    street TEXT,
    number TEXT,
    complement TEXT,
    district TEXT,
    city TEXT,
    state TEXT,
    postal_code TEXT,
    country TEXT
);

CREATE INDEX idx_purchases_user_id
    ON purchases (user_id);

CREATE INDEX idx_purchases_merchant_id
    ON purchases (merchant_id);

CREATE INDEX idx_purchases_purchase_date
    ON purchases (purchase_date);


-- Purchase items
CREATE TABLE purchase_items (
    id UUID PRIMARY KEY,
    purchase_id UUID NOT NULL,

    original_description VARCHAR(255) NOT NULL,
    merchant_sku VARCHAR(100),

    quantity DECIMAL(10, 3) NOT NULL
        CHECK (quantity > 0),

    quantity_unit VARCHAR(20) NOT NULL
        CHECK (quantity_unit IN ('UNIT', 'KG', 'G', 'L', 'ML')),

    unit_price DECIMAL(10, 2) NOT NULL
        CHECK (unit_price > 0),

    unit_price_currency VARCHAR(3) NOT NULL
        REFERENCES currencies (code),

    total_price DECIMAL(10, 2) NOT NULL
        CHECK (total_price >= 0),

    total_price_currency VARCHAR(3) NOT NULL
        REFERENCES currencies (code),

    CONSTRAINT fk_purchase_items_purchase
        FOREIGN KEY (purchase_id)
        REFERENCES purchases (id)
        ON DELETE CASCADE
);

CREATE INDEX idx_purchase_items_purchase_id
    ON purchase_items (purchase_id);
