
import { z } from 'zod';

const currencySchema = z.string().regex(/^[A-Z]{3}$/);

const moneySchema = z.strictObject({
  value: z.number(),
  currency: currencySchema,
});

const purchaseLocationSchema = z.strictObject({
  street: z.string(),
  number: z.string(),
  complement: z.string().nullable().optional(),
  district: z.string().nullable().optional(),
  city: z.string(),
  state: z.string(),
  postalCode: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
});

const purchaseItemSchema = z.strictObject({
  originalDescription: z.string(),
  merchantSku: z.string().nullable().optional(),

  quantity: z.strictObject({
    amount: z.number(),
    unit: z.enum(['UNIT', 'KG', 'G', 'L', 'ML']),
  }),

  unitPrice: moneySchema,
  totalPrice: moneySchema,
});

export const registerPurchaseBodySchema = z.strictObject({
  merchantId: z.string(),

  // ISO 8601 com informação de fuso horário.
  purchaseDate: z.iso.datetime({ offset: true }),

  source: z.enum(['NFC_E', 'WEBSITE', 'MANUAL']),

  totalAmount: moneySchema,

  location: purchaseLocationSchema.nullable().optional(),

  items: z.array(purchaseItemSchema),
});

export type RegisterPurchaseBody = z.infer<
  typeof registerPurchaseBodySchema
>;
