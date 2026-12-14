/**
 * Purchase Context - Application Layer Use Case
 *
 * RegisterPurchaseUseCase orchestrates the registration of a Purchase.
 *
 * Responsibilities:
 * - Validate required application input.
 * - Create the Purchase aggregate.
 * - Assemble PurchaseItem entities.
 * - Register the aggregate through its domain lifecycle.
 * - Persist the aggregate through the repository port.
 * - Return the registration result.
 *
 * This Use Case has NO knowledge of database technologies.
 *
 * Dependencies:
 * - IPurchaseRepository (port)
 * - Purchase and PurchaseItem domain entities
 */

import type { IIdGenerator } from '../ports/IIdGenerator.js';

import {
  Purchase,
  type PurchaseId,
  type MerchantId,
  type UserId,
} from '../../domain/entities/Purchase.js';

import {
  PurchaseItem,
  type PurchaseItemId,
} from '../../domain/entities/PurchaseItem.js';

import type {
  IPurchaseRepository,
} from '../../domain/purchase.repository.js';

import type {
  RegisterPurchaseInputDTO,
  RegisterPurchaseOutputDTO,
} from '../dtos/RegisterPurchaseDTO.js';

/**
 * Register Purchase Use Case.
 *
 * Orchestrates the creation, assembly, registration and persistence
 * of a Purchase aggregate.
 */
export class RegisterPurchaseUseCase {
  constructor(
    private readonly purchaseRepository: IPurchaseRepository,
    private readonly idGenerator: IIdGenerator
  ) {}

  /**
   * Execute the use case.
   *
   * @param inputDTO Input data from the caller.
   * @param userId Authenticated user identifier supplied by the trusted application context.
   * @returns Output DTO with the registered Purchase metadata.
   * @throws InsufficientPurchaseDataError if required input is missing.
   */
  public async execute(
    inputDTO: RegisterPurchaseInputDTO,
    userId: UserId
  ): Promise<RegisterPurchaseOutputDTO> {

    // ===== CREATE PURCHASE =====

    const purchaseId = this.idGenerator.generate() as PurchaseId;
    const merchantId = inputDTO.merchantId as MerchantId;

    const purchase: Purchase = Purchase.create(
      purchaseId,
      userId,
      merchantId,
      inputDTO.totalAmount,
      inputDTO.source,
      inputDTO.purchaseDate,
      inputDTO.location ?? null
    );

    // ===== ASSEMBLE PURCHASE ITEMS =====

    for (const itemDTO of inputDTO.items) {
      const itemId = this.idGenerator.generate() as PurchaseItemId;

      const item = PurchaseItem.create(
        itemId,
        itemDTO.originalDescription,
        itemDTO.quantity,
        itemDTO.unitPrice,
        itemDTO.totalPrice,
        itemDTO.merchantSku ?? null
      );

      purchase.addItem(item);
    }

    // ===== REGISTER AGGREGATE =====

    purchase.register();

    // ===== PERSIST =====

    await this.purchaseRepository.save(purchase);

    // ===== RETURN OUTPUT =====

    return {
      id: purchase.id,
      totalAmount: purchase.totalAmount,
      status: 'Registered',
    };
  }
}