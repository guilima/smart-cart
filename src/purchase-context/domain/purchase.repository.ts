
/**
 * Purchase Context - Repository Port (Domain Layer Interface)
 *
 * Repository interface defining the contract between the application layer
 * and infrastructure layer. This is a port in the Clean Architecture terminology.
 *
 * Infrastructure implementations (e.g., InMemoryPurchaseRepository) provide
 * concrete database access. The application layer depends only on this port,
 * not on any specific implementation.
 */

import type { Purchase, PurchaseId, MerchantId } from './entities/Purchase.js';

/**
 * Repository port for accessing purchase data.
 * Defines ONLY the necessary operations for the bounded context.
 * This interface contains no knowledge of database technologies.
 */
export interface IPurchaseRepository {
  /**
   * Save a purchase aggregate to the data store.
   * @param purchase The complete Purchase aggregate to persist.
   */
  save(purchase: Purchase): Promise<void>;

  /**
   * Find a purchase by its unique identifier.
   * @param id The PurchaseId to search for.
   * @returns The Purchase if found, null otherwise.
   */
  findById(id: PurchaseId): Promise<Purchase | null>;

  /**
   * Find all purchases for a specific merchant.
   * Used for querying purchase history per merchant.
   * @param merchantId The MerchantId to filter by.
   * @returns All purchases for the specified merchant.
   */
  findByMerchantId(merchantId: MerchantId): Promise<Purchase[]>;
}
