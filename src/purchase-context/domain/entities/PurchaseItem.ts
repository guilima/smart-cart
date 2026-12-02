import { InsufficientPurchaseDataError, InvalidPurchaseItemCurrencyError, InvalidUnitPriceError } from '../purchase.errors.js';
import type { Money } from './Purchase.js';

// ===== IDENTIFIERS =====
export type PurchaseItemId = string & { readonly brand: 'PurchaseItemId' };

// ===== VALUE OBJECTS (Evoluir para classes em value-objects/ quando ganharem regras próprias) =====
export const UnitOfMeasure = {
  UNIT: 'UNIT',
  KG: 'KG',
  G: 'G',
  L: 'L',
  ML: 'ML',
} as const;

export type UnitOfMeasure =
  (typeof UnitOfMeasure)[keyof typeof UnitOfMeasure];

export interface Quantity {
  readonly amount: number;
  readonly unit: UnitOfMeasure;
}

function freezeQuantity(quantity: Quantity): Quantity {
  return Object.freeze({ ...quantity });
}

function freezeMoney(money: Money): Money {
  return Object.freeze({ ...money });
}

// ===== PROPERTIES =====

export interface PurchaseItemProps {
  id: PurchaseItemId;
  originalDescription: string;
  merchantSku: string | null;
  quantity: Quantity;
  unitPrice: Money;
  totalPrice: Money;
}

/**
 * Represents a single transaction line item row on a supermarket receipt.
 * Pure TypeScript domain concept with zero external framework dependencies.
 */
export class PurchaseItem {
  private constructor(
    public readonly id: PurchaseItemId,
    public readonly originalDescription: string,
    public readonly merchantSku: string | null,
    public readonly quantity: Quantity,
    public readonly unitPrice: Money,
    public readonly totalPrice: Money
  ) {}

  /**
   * Factory method executing business invariants before letting an object instantiate.
   */
  public static create(
    id: PurchaseItemId,
    originalDescription: string,
    quantity: Quantity,
    unitPrice: Money,
    totalPrice: Money,
    merchantSku: string | null = null
  ): PurchaseItem {
    const trimmedDescription = originalDescription.trim();
    if (!trimmedDescription) {
      throw new InsufficientPurchaseDataError('Original description cannot be empty');
    }
    if (!Object.values(UnitOfMeasure).includes(quantity.unit)) {
      throw new InsufficientPurchaseDataError(
        'Invalid quantity unit'
      );
    }
    if (
      !Number.isFinite(quantity.amount) ||
      quantity.amount <= 0
    ) {
      throw new InsufficientPurchaseDataError(
        'Quantity must be a finite number greater than zero'
      );
    }
    if (
      !Number.isFinite(unitPrice.value) ||
      unitPrice.value <= 0
    ) {
      throw new InvalidUnitPriceError(
        'The unit price of the product must be a finite number greater than zero'
      );
    }

    if (
      !Number.isFinite(totalPrice.value) ||
      totalPrice.value < 0
    ) {
      throw new InsufficientPurchaseDataError(
        'Total price must be a finite number greater than or equal to zero'
      );
    }

    if (unitPrice.currency !== totalPrice.currency) {
      throw new InvalidPurchaseItemCurrencyError(
        'Unit price and total price must use the same currency'
      );
    }

    const normalizedSku = merchantSku?.trim() ? merchantSku.trim() : null;

    return new PurchaseItem(
      id,
      trimmedDescription,
      normalizedSku,
      freezeQuantity(quantity),
      freezeMoney(unitPrice),
      freezeMoney(totalPrice)
    );
  }

  /**
   * Reconstitutes an existing PurchaseItem from persistence without triggering creation rules.
   */
  public static reconstitute(props: PurchaseItemProps): PurchaseItem {
    return new PurchaseItem(
      props.id,
      props.originalDescription,
      props.merchantSku,
      freezeQuantity(props.quantity),
      freezeMoney(props.unitPrice),
      freezeMoney(props.totalPrice)
    );
  }
}