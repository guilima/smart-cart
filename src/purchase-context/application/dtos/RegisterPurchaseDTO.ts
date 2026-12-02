/**
 * Purchase Context - Application Layer DTOs
 *
 * Data Transfer Objects used by the Register Purchase use case.
 * These are plain data contracts that application controllers, CLI handlers,
 * or API endpoints use to communicate with Use Cases.
 */

import type { PurchaseId } from '../../domain/entities/Purchase.js';
import type { UnitOfMeasure } from '../../domain/entities/PurchaseItem.js';

// ===== INPUT DTO =====

/**
 * Input data contract for registering a new purchase.
 * This is what the Application Controller or Entry Point sends to the Use Case.
 *
 * Uses primitive types for direct API/JSON compatibility. The use case
 * is responsible for converting these into validated domain value objects.
 */
export interface RegisterPurchaseInputDTO {
  /**
   * ID of the merchant where the purchase took place.
   * A string reference to the Catalog Context (no direct FK).
   */
  merchantId: string;

  /** Date and time when the transaction took place. */
  purchaseDate: Date;

  /**
   * Identifies the channel through which the Purchase was registered.
   * Represents registration provenance, not location provenance.
   */
  source: 'NFC_E' | 'WEBSITE' | 'MANUAL';

  /**
   * Total amount recorded for the purchase receipt.
   * Preserves the receipt value rather than deriving it from line items.
   */
  totalAmount: {
    value: number;
    currency: string;
  };

  /**
   * Historical transaction location snapshot.
   * Independent of the Merchant's current Catalog address.
   * Unknown fields remain null and must not be inferred.
   */
  location?: {
    street: string | null;
    number: string | null;
    complement: string | null;
    district: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    country: string | null;
  } | null;

  /**
   * Individual line items recorded on the transaction receipt.
   * Product identity resolution is not part of Purchase registration.
   */
  items: Array<{
    /**
     * Original item description as recorded by the receipt source.
     * Preserved for historical integrity and future product resolution.
     */
    originalDescription: string;

    /**
     * Merchant-specific item code, when present.
     */
    merchantSku?: string | null;

    /**
     * Purchased quantity, including its unit of measurement.
     * Supports fractional quantities for weighed products.
     */
    quantity: {
      amount: number;
      unit: UnitOfMeasure;
    };

    /**
     * Amount paid per unit on this specific transaction.
     * Includes the currency of the recorded value.
     */
    unitPrice: {
      value: number;
      currency: string;
    };

    /**
     * Total price recorded for this receipt line.
     * Preserved independently from quantity multiplied by unit price,
     * accounting for receipt-specific rounding, discounts or adjustments.
     */
    totalPrice: {
      value: number;
      currency: string;
    };
  }>;
}

// ===== OUTPUT DTO =====

/**
 * Output data contract returned by the Register Purchase use case.
 * Contains the results of the purchase registration for the caller.
 */
export interface RegisterPurchaseOutputDTO {
  /** Unique identifier generated for this purchase receipt. */
  id: PurchaseId;

  /**
   * Total amount recorded for the registered Purchase.
   * Includes the currency to avoid ambiguity.
   */
  totalAmount: {
    value: number;
    currency: string;
  };

  /** Current processing status of the purchase. */
  status: 'Registered';
}