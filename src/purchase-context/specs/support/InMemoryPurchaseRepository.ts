/**
 * Purchase Context - Infrastructure Layer Implementation
 *
 * InMemoryPurchaseRepository provides an in-memory implementation of the IPurchaseRepository
 * port. This implementation does NOT touch any real database libraries.
 *
 * Use this for isolated testing and feature verification, and replace with
 * real database implementations later (e.g., TypeORM, Prisma).
 */

import type { IPurchaseRepository } from '../../domain/purchase.repository.js';
import type { PurchaseId, MerchantId, Purchase } from '../../domain/entities/Purchase.js';

/**
 * Simple in-memory storage for Purchase aggregates.
 *
 * This implementation is primarily used for isolated unit tests
 * and for Feature testing using the injected BDD test harness.
 * It serves as a placeholder for real database implementations.
 *
 * WARNING: This is NOT production-ready. Data is lost on application restart.
 */
export class InMemoryPurchaseRepository implements IPurchaseRepository {
  /**
   * In-memory storage for purchases.
   * Private to enforce encapsulation - use methods instead of direct access.
   */
  private readonly storage: Map<string, Purchase> = new Map();

  /**
   * Save a purchase aggregate to the in-memory storage.
   * This is the concrete implementation of the repository port.
   */
  async save(purchase: Purchase): Promise<void> {
    this.storage.set(purchase.id, purchase);
  }

  /**
   * Find a purchase by its unique identifier.
   */
  async findById(id: PurchaseId): Promise<Purchase | null> {
    return this.storage.get(id) ?? null;
  }

  /**
   * Find all purchases for a specific merchant.
   */
  async findByMerchantId(merchantId: MerchantId): Promise<Purchase[]> {
    const results: Purchase[] = [];

    for (const purchase of this.storage.values()) {
      if (purchase.merchantId === merchantId) {
        results.push(purchase);
      }
    }

    return results;
  }

  /**
   * Clear all stored data.
   * Useful for test isolation between scenarios.
   */
  clear(): void {
    this.storage.clear();
  }

  /**
   * Get the current number of stored purchases.
   * Used in testing and monitoring.
   */
  get count(): number {
    return this.storage.size;
  }
}