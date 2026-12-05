import type { ColumnType } from 'kysely';

type Timestamp = ColumnType<Date, Date | string, Date | string>;
type Numeric = ColumnType<string, number | string, number | string>;

export interface Database {
  currencies: {
    code: string;
  };

  purchases: {
    id: string;
    user_id: string;
    merchant_id: string;
    purchase_date: Timestamp;
    created_at: Timestamp;
    total_amount: Numeric;
    currency: string;
    status: 'Draft' | 'Registered';
    source: 'NFC_E' | 'WEBSITE' | 'MANUAL';
    street: string | null;
    number: string | null;
    complement: string | null;
    district: string | null;
    city: string | null;
    state: string | null;
    postal_code: string | null;
    country: string | null;
  };

  purchase_items: {
    id: string;
    purchase_id: string;
    original_description: string;
    merchant_sku: string | null;
    quantity: Numeric;
    quantity_unit: 'UNIT' | 'KG' | 'G' | 'L' | 'ML';
    unit_price: Numeric;
    unit_price_currency: string;
    total_price: Numeric;
    total_price_currency: string;
  };
}
