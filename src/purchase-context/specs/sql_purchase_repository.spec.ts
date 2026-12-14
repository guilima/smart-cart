
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { SqlPurchaseRepository } from '../infrastructure/repositories/SqlPurchaseRepository.js';
import { createPostgresPool } from '../../shared-kernel/infrastructure/database/PostgresConnection.js';
import { createKyselyDatabase } from '../../shared-kernel/infrastructure/database/KyselyDatabase.js';

import { Purchase } from '../domain/entities/Purchase.js';
import type { PurchaseId, UserId, MerchantId } from '../domain/entities/Purchase.js';
import { PurchaseItem } from '../domain/entities/PurchaseItem.js';
import type { PurchaseItemId } from '../domain/entities/PurchaseItem.js';

process.loadEnvFile();

const pool = createPostgresPool();
const db = createKyselyDatabase(pool);
const repository = new SqlPurchaseRepository(db);

let createdPurchaseIds: string[] = [];

function createPurchase(
  options: {
    id?: string;
    merchantId?: string;
    description?: string;
    itemId?: string;
    totalAmount?: number;
    createdAt?: Date;
  } = {},
): Purchase {
  const purchaseId = (options.id ?? randomUUID()) as PurchaseId;

  const purchase = Purchase.create(
    purchaseId,
    randomUUID() as UserId,
    (options.merchantId ?? randomUUID()) as MerchantId,
    {
      value: options.totalAmount ?? 25,
      currency: 'BRL',
    },
    'MANUAL',
    new Date('2026-01-15T12:00:00.000Z'),
    undefined,
    options.createdAt,
  );

  const item = PurchaseItem.create(
    (options.itemId ?? randomUUID()) as PurchaseItemId,
    options.description ?? 'Arroz 5kg',
    { amount: 1, unit: 'UNIT' },
    { value: 25, currency: 'BRL' },
    { value: 25, currency: 'BRL' },
  );

  purchase.addItem(item);
  purchase.register();

  createdPurchaseIds.push(purchaseId);

  return purchase;
}

describe('SqlPurchaseRepository', () => {
  beforeAll(async () => {
    await db.selectFrom('currencies')
      .select('code')
      .where('code', '=', 'BRL')
      .executeTakeFirstOrThrow();
  });

  beforeEach(() => {
    createdPurchaseIds = [];
  });

  afterEach(async () => {
    if (createdPurchaseIds.length === 0) return;
  
    await db
      .deleteFrom('purchases')
      .where('id', 'in', [...new Set(createdPurchaseIds)])
      .execute();
  });

  afterAll(async () => {
    await db.destroy();
  });

  it('saves a purchase and retrieves it with its items', async () => {
    const purchase = createPurchase();

    await repository.save(purchase);

    const result = await repository.findById(purchase.id);

    expect(result).not.toBeNull();
    expect(result!.id).toBe(purchase.id);
    expect(result!.totalAmount.value).toBe(25);
    expect(result!.totalAmount.currency).toBe('BRL');
    expect(result!.status).toBe('Registered');
    expect(result!.items).toHaveLength(1);
    expect(result!.items[0].originalDescription).toBe('Arroz 5kg');
  });

  it('returns null when the purchase does not exist', async () => {
    const result = await repository.findById(
      randomUUID() as PurchaseId,
    );

    expect(result).toBeNull();
  });

  it('replaces the existing purchase items when saving the same purchase ID', async () => {
    const firstPurchase = createPurchase({
      description: 'Arroz 5kg',
    });

    await repository.save(firstPurchase);

    const updatedPurchase = createPurchase({
      id: firstPurchase.id,
      description: 'Feijão 1kg',
      totalAmount: 40,
    });

    await repository.save(updatedPurchase);

    const result = await repository.findById(firstPurchase.id);

    expect(result).not.toBeNull();
    expect(result!.totalAmount.value).toBe(40);
    expect(result!.items).toHaveLength(1);
    expect(result!.items[0].originalDescription).toBe('Feijão 1kg');
  });


  it('finds all purchases for a merchant with their respective items', async () => {
    const merchantId = randomUUID();

    const firstPurchase = createPurchase({
      merchantId,
      description: 'Arroz 5kg',
    });

    const secondPurchase = createPurchase({
      merchantId,
      description: 'Feijão 1kg',
    });

    await repository.save(firstPurchase);
    await repository.save(secondPurchase);

    const results = await repository.findByMerchantId(
      merchantId as MerchantId,
    );

    expect(results).toHaveLength(2);

    const descriptions = results
      .flatMap((purchase) => purchase.items)
      .map((item) => item.originalDescription)
      .sort();

    expect(descriptions).toEqual(['Arroz 5kg', 'Feijão 1kg']);

    for (const purchase of results) {
      expect(purchase.merchantId).toBe(merchantId);
      expect(purchase.items).toHaveLength(1);
    }
  });


  it('rolls back the entire transaction when an item insert fails', async () => {
    const conflictingItemId = randomUUID();

    // Compra original que deverá permanecer intacta.
    const originalPurchase = createPurchase({
      description: 'Arroz original',
    });

    // Outra compra que já possui o ID de item que provocará o conflito.
    const otherPurchase = createPurchase({
      description: 'Feijão conflitante',
      itemId: conflictingItemId,
    });

    await repository.save(originalPurchase);
    await repository.save(otherPurchase);

    // Tenta atualizar a primeira compra usando um ID de item já existente.
    const invalidUpdate = createPurchase({
      id: originalPurchase.id,
      description: 'Arroz atualizado',
      itemId: conflictingItemId,
      totalAmount: 50,
    });

    await expect(repository.save(invalidUpdate)).rejects.toThrow();

    // A atualização do agregado deve ter sido revertida.
    const persistedPurchase = await repository.findById(
      originalPurchase.id,
    );

    expect(persistedPurchase).not.toBeNull();
    expect(persistedPurchase!.totalAmount.value).toBe(25);
    expect(persistedPurchase!.items).toHaveLength(1);
    expect(persistedPurchase!.items[0].originalDescription)
      .toBe('Arroz original');

    // A compra que provocou o conflito também deve permanecer intacta.
    const persistedOtherPurchase = await repository.findById(
      otherPurchase.id,
    );

    expect(persistedOtherPurchase).not.toBeNull();
    expect(persistedOtherPurchase!.items[0].originalDescription)
      .toBe('Feijão conflitante');
  });

  it('preserves the original created_at when updating a purchase', async () => {
    const originalCreatedAt = new Date('2026-01-15T12:00:00.000Z');
    const updatedCreatedAt = new Date('2026-02-15T12:00:00.000Z');
  
    const originalPurchase = createPurchase({
      createdAt: originalCreatedAt,
    });
  
    await repository.save(originalPurchase);
  
    const updatedPurchase = createPurchase({
      id: originalPurchase.id,
      description: 'Arroz atualizado',
      totalAmount: 40,
      createdAt: updatedCreatedAt,
    });
  
    await repository.save(updatedPurchase);
  
    const result = await repository.findById(originalPurchase.id);
  
    expect(result).not.toBeNull();
    expect(result!.createdAt).toEqual(originalCreatedAt);
  });


});
