import { describe, expect, it } from 'vitest';

import { registerPurchaseBodySchema } from '../schemas/register-purchase.schema.js';

const validMoney = { value: 25.5, currency: 'BRL' };

const validItem = {
  originalDescription: 'Arroz 5kg',
  merchantSku: null,
  quantity: { amount: 1, unit: 'UNIT' },
  unitPrice: validMoney,
  totalPrice: validMoney,
};

const validPurchase = {
  merchantId: 'merchant-123',
  purchaseDate: '2026-12-16T10:30:00.000Z',
  source: 'MANUAL',
  totalAmount: { value: 120.5, currency: 'BRL' },
  location: null,
  items: [validItem],
};

const validLocation = {
  street: 'Avenida Paulista',
  number: '1000',
  city: 'São Paulo',
  state: 'SP',
};

function withoutField<T extends object, K extends keyof T>(
  value: T,
  field: K,
): Omit<T, K> {
  const { [field]: _, ...rest } = value;
  return rest;
}

describe('registerPurchaseBodySchema', () => {
  it('accepts a valid purchase', () => {
    expect(registerPurchaseBodySchema.safeParse(validPurchase).success).toBe(true);
  });

  it.each(['merchantId', 'purchaseDate', 'source', 'totalAmount', 'items'] as const)(
    'rejects a purchase without %s',
    (field) => {
      expect(registerPurchaseBodySchema.safeParse(withoutField(validPurchase, field)).success).toBe(false);
    },
  );

  it('rejects userId supplied in the request body', () => {
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, userId: 'user-123' }).success).toBe(false);
  });

  it('rejects unknown properties in the request body', () => {
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, unexpected: true }).success).toBe(false);
  });

  it.each(['NFC_E', 'WEBSITE', 'MANUAL'])('accepts purchase source: %s', (source) => {
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, source }).success).toBe(true);
  });

  it('rejects an unsupported purchase source', () => {
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, source: 'EMAIL' }).success).toBe(false);
  });

  it.each(['2026-12-16T10:30:00.000Z', '2026-12-16T10:30:00-03:00'])(
    'accepts an ISO date with timezone: %s',
    (purchaseDate) => {
      expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, purchaseDate }).success).toBe(true);
    },
  );

  it.each(['not-a-date', '2026-12-16T10:30:00'])(
    'rejects an invalid date or a date without timezone: %s',
    (purchaseDate) => {
      expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, purchaseDate }).success).toBe(false);
    },
  );

  it('accepts an omitted location', () => {
    expect(registerPurchaseBodySchema.safeParse(withoutField(validPurchase, 'location')).success).toBe(true);
  });

  it('accepts a null location', () => {
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, location: null }).success).toBe(true);
  });

  it('accepts a location with only required fields', () => {
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, location: validLocation }).success).toBe(true);
  });

  it('accepts a complete location', () => {
    const location = {
      ...validLocation,
      complement: 'Apartment 101',
      district: 'Bela Vista',
      postalCode: '01310-100',
      country: 'BR',
    };
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, location }).success).toBe(true);
  });

  it.each(['street', 'number', 'city', 'state'] as const)(
    'rejects a location without %s',
    (field) => {
      const location = withoutField(validLocation, field);
      expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, location }).success).toBe(false);
    },
  );

  it('rejects unknown properties in location', () => {
    const location = { ...validLocation, latitude: -23.5505 };
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, location }).success).toBe(false);
  });

  it.each(['UNIT', 'KG', 'G', 'L', 'ML'])('accepts unit of measure: %s', (unit) => {
    const item = { ...validItem, quantity: { amount: 1, unit } };
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, items: [item] }).success).toBe(true);
  });

  it('rejects an unsupported unit of measure', () => {
    const item = { ...validItem, quantity: { amount: 1, unit: 'BOX' } };
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, items: [item] }).success).toBe(false);
  });

  it.each(['originalDescription', 'quantity', 'unitPrice', 'totalPrice'] as const)(
    'rejects a purchase item without %s',
    (field) => {
      const item = withoutField(validItem, field);
      expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, items: [item] }).success).toBe(false);
    },
  );

  it('rejects unknown properties in a purchase item', () => {
    const item = { ...validItem, productId: 'product-123' };
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, items: [item] }).success).toBe(false);
  });

  it('rejects unknown properties in quantity', () => {
    const item = { ...validItem, quantity: { ...validItem.quantity, precision: 2 } };
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, items: [item] }).success).toBe(false);
  });

  it.each(['BRL', 'USD', 'EUR', 'GBP', 'JPY'])('accepts currency format: %s', (currency) => {
    const money = { ...validMoney, currency };
    const item = { ...validItem, unitPrice: money, totalPrice: money };
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, totalAmount: money, items: [item] }).success).toBe(true);
  });

  it.each(
    (['totalAmount', 'unitPrice', 'totalPrice'] as const).flatMap((field) =>
      ['brl', 'US', 'USDD', 'B1L', ''].map((currency) => ({ field, currency })),
    ),
  )('rejects invalid currency $currency in $field', ({ field, currency }) => {
    const money = { ...validMoney, currency };
    const item = { ...validItem, ...(field === 'totalAmount' ? {} : { [field]: money }) };
    const input = { ...validPurchase, ...(field === 'totalAmount' ? { totalAmount: money } : {}), items: [item] };
    expect(registerPurchaseBodySchema.safeParse(input).success).toBe(false);
  });

  it('rejects unknown properties in totalAmount', () => {
    const totalAmount = { ...validMoney, precision: 2 };
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, totalAmount }).success).toBe(false);
  });

  it.each(['unitPrice', 'totalPrice'] as const)('rejects unknown properties in %s', (field) => {
    const item = { ...validItem, [field]: { ...validMoney, precision: 2 } };
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, items: [item] }).success).toBe(false);
  });

  it('accepts an empty items array at schema level', () => {
    expect(registerPurchaseBodySchema.safeParse({ ...validPurchase, items: [] }).success).toBe(true);
  });
});