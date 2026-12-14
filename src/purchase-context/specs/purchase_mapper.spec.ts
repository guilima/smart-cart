import { describe, expect, it } from 'vitest';

import {
  toDomainPurchase,
  toPersistencePurchase,
  toPersistencePurchaseItem,
} from '../infrastructure/repositories/mappers/PurchaseMapper.js';

import type { Purchase } from '../domain/entities/Purchase.js';
import type { PurchaseItem } from '../domain/entities/PurchaseItem.js';

type PurchaseRow = Parameters<typeof toDomainPurchase>[0];
type PurchaseItemRow = Parameters<typeof toDomainPurchase>[1][number];

const purchaseDate = new Date('2026-01-15T12:00:00.000Z');
const createdAt = new Date('2026-01-15T13:00:00.000Z');

function createPurchaseRow(
  overrides: Partial<PurchaseRow> = {},
): PurchaseRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    user_id: '22222222-2222-4222-8222-222222222222',
    merchant_id: '33333333-3333-4333-8333-333333333333',
    purchase_date: purchaseDate,
    created_at: createdAt,
    total_amount: '25.00',
    currency: 'BRL',
    status: 'Registered',
    source: 'MANUAL',
    street: null,
    number: null,
    complement: null,
    district: null,
    city: null,
    state: null,
    postal_code: null,
    country: null,
    ...overrides,
  } as PurchaseRow;
}

function createPurchaseItemRow(
  overrides: Partial<PurchaseItemRow> = {},
): PurchaseItemRow {
  return {
    id: '44444444-4444-4444-8444-444444444444',
    purchase_id: '11111111-1111-4111-8111-111111111111',
    original_description: 'Arroz 5kg',
    merchant_sku: null,
    quantity: '1.500',
    quantity_unit: 'KG',
    unit_price: '10.50',
    unit_price_currency: 'BRL',
    total_price: '15.75',
    total_price_currency: 'BRL',
    ...overrides,
  } as PurchaseItemRow;
}

describe('PurchaseMapper', () => {
  describe('toDomainPurchase', () => {
    it('maps a purchase without location to the domain', () => {
      const result = toDomainPurchase(createPurchaseRow(), []);

      expect(result.totalAmount.value).toBe(25);
      expect(result.totalAmount.currency).toBe('BRL');
      expect(result.purchaseDate).toEqual(purchaseDate);
      expect(result.createdAt).toEqual(createdAt);
      expect(result.location).toBeNull();
      expect(result.items).toHaveLength(0);
    });

    it('preserves partially populated historical location data', () => {
      const row = createPurchaseRow({
        street: 'Rua das Flores',
        city: 'Sao Paulo',
        country: 'BR',
      });

      const result = toDomainPurchase(row, []);

      expect(result.location).toEqual({
        street: 'Rua das Flores',
        number: null,
        complement: null,
        district: null,
        city: 'Sao Paulo',
        state: null,
        postalCode: null,
        country: 'BR',
      });
    });

    it('converts item numeric values and preserves a null SKU', () => {
      const itemRow = createPurchaseItemRow();

      const result = toDomainPurchase(
        createPurchaseRow(),
        [itemRow],
      );

      expect(result.items).toHaveLength(1);
      expect(result.items[0].quantity).toEqual({
        amount: 1.5,
        unit: 'KG',
      });
      expect(result.items[0].unitPrice).toEqual({
        value: 10.5,
        currency: 'BRL',
      });
      expect(result.items[0].totalPrice).toEqual({
        value: 15.75,
        currency: 'BRL',
      });
      expect(result.items[0].merchantSku).toBeNull();
    });
  });

  describe('toPersistencePurchase', () => {
    it('maps a domain purchase with its location to persistence fields', () => {
      const purchase = {
        id: '11111111-1111-4111-8111-111111111111',
        userId: '22222222-2222-4222-8222-222222222222',
        merchantId: '33333333-3333-4333-8333-333333333333',
        purchaseDate,
        createdAt,
        totalAmount: {
          value: 25,
          currency: 'BRL',
        },
        status: 'Draft',
        source: 'MANUAL',
        location: {
          street: 'Rua das Flores',
          number: '100',
          complement: null,
          district: 'Centro',
          city: 'Sao Paulo',
          state: 'SP',
          postalCode: '01000-000',
          country: 'BR',
        },
      } as unknown as Purchase;

      const result = toPersistencePurchase(purchase);

      expect(result).toMatchObject({
        street: 'Rua das Flores',
        number: '100',
        complement: null,
        district: 'Centro',
        city: 'Sao Paulo',
        state: 'SP',
        postal_code: '01000-000',
        country: 'BR',
        total_amount: 25,
        currency: 'BRL',
        purchase_date: purchaseDate,
        created_at: createdAt,
      });
    });
  });

  describe('toPersistencePurchaseItem', () => {
    it('maps a domain item to persistence fields', () => {
      const item = {
        id: '44444444-4444-4444-8444-444444444444',
        originalDescription: 'Arroz 5kg',
        merchantSku: null,
        quantity: {
          amount: 1.5,
          unit: 'KG',
        },
        unitPrice: {
          value: 10.5,
          currency: 'BRL',
        },
        totalPrice: {
          value: 15.75,
          currency: 'BRL',
        },
      } as unknown as PurchaseItem;

      const purchaseId = '11111111-1111-4111-8111-111111111111' as Purchase['id'];

      const result = toPersistencePurchaseItem(item, purchaseId);

      expect(result).toMatchObject({
        purchase_id: purchaseId,
        original_description: 'Arroz 5kg',
        merchant_sku: null,
        quantity: 1.5,
        quantity_unit: 'KG',
        unit_price: 10.5,
        unit_price_currency: 'BRL',
        total_price: 15.75,
        total_price_currency: 'BRL',
      });
    });
  });
});
