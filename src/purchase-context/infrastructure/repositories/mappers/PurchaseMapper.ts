import { Purchase, type Money } from '../../../domain/entities/Purchase.js';
import { PurchaseItem, type PurchaseItemId } from '../../../domain/entities/PurchaseItem.js';
import type { Database } from '../../../../shared-kernel/infrastructure/database/Database.js';
import type { Selectable, Insertable } from 'kysely';

type PurchaseRow = Selectable<Database['purchases']>;
type PurchaseItemRow = Selectable<Database['purchase_items']>;

type NewPurchaseRow = Insertable<Database['purchases']>;
type NewPurchaseItemRow = Insertable<Database['purchase_items']>;

function toDomainPurchaseItem(row: PurchaseItemRow): PurchaseItem {
  return PurchaseItem.reconstitute({
    id: row.id as PurchaseItemId,
    originalDescription: row.original_description,
    merchantSku: row.merchant_sku,
    quantity: {
      amount: Number(row.quantity),
      unit: row.quantity_unit,
    },
    unitPrice: {
      value: Number(row.unit_price),
      currency: row.unit_price_currency,
    } satisfies Money,
    totalPrice: {
      value: Number(row.total_price),
      currency: row.total_price_currency,
    } satisfies Money,
  });
}

export function toDomainPurchase(
  row: PurchaseRow,
  itemRows: PurchaseItemRow[],
): Purchase {
  const locationFields = [
    row.street,
    row.number,
    row.complement,
    row.district,
    row.city,
    row.state,
    row.postal_code,
    row.country,
  ];

  const hasLocation = locationFields.some(
    (field) => field !== null,
  );

  return Purchase.reconstitute({
    id: row.id as Purchase['id'],
    userId: row.user_id as Purchase['userId'],
    merchantId: row.merchant_id as Purchase['merchantId'],
    purchaseDate: row.purchase_date,
    createdAt: row.created_at,
    totalAmount: {
      value: Number(row.total_amount),
      currency: row.currency,
    },
    source: row.source,
    status: row.status,
    location: hasLocation
      ? {
          street: row.street,
          number: row.number,
          complement: row.complement,
          district: row.district,
          city: row.city,
          state: row.state,
          postalCode: row.postal_code,
          country: row.country,
        }
      : null,
    items: itemRows.map(toDomainPurchaseItem),
  });
}

export function toPersistencePurchase(
  purchase: Purchase,
): NewPurchaseRow {
  const location = purchase.location;

  return {
    id: purchase.id,
    user_id: purchase.userId,
    merchant_id: purchase.merchantId,
    purchase_date: purchase.purchaseDate,
    created_at: purchase.createdAt,
    total_amount: purchase.totalAmount.value,
    currency: purchase.totalAmount.currency,
    status: purchase.status,
    source: purchase.source,
    street: location?.street ?? null,
    number: location?.number ?? null,
    complement: location?.complement ?? null,
    district: location?.district ?? null,
    city: location?.city ?? null,
    state: location?.state ?? null,
    postal_code: location?.postalCode ?? null,
    country: location?.country ?? null,
  };
}

export function toPersistencePurchaseItem(
  item: PurchaseItem,
  purchaseId: Purchase['id'],
): NewPurchaseItemRow {
  return {
    id: item.id,
    purchase_id: purchaseId,
    original_description: item.originalDescription,
    merchant_sku: item.merchantSku,
    quantity: item.quantity.amount,
    quantity_unit: item.quantity.unit,
    unit_price: item.unitPrice.value,
    unit_price_currency: item.unitPrice.currency,
    total_price: item.totalPrice.value,
    total_price_currency: item.totalPrice.currency,
  };
}