
import { InsufficientPurchaseDataError, InvalidPurchaseItemCurrencyError, PurchaseAlreadyRegisteredError } from '../purchase.errors.js';
import { PurchaseItem } from './PurchaseItem.js';

// ===== IDENTIFIERS =====
export type UserId = string & { readonly brand: 'UserId' };
export type PurchaseId = string & { readonly brand: 'PurchaseId' };
export type MerchantId = string & { readonly brand: 'MerchantId' };

// ===== DOMAIN VALUES =====

/** FIXME
 * PurchaseItem shouldn't depend on the file of another entity just to obtain a shared value-object type.
 * Extract Money into a shared value-object module, but I wouldn't block this implementation on it.
 */
export interface Money {
  readonly value: number;
  readonly currency: string;
}

function freezeMoney(money: Money): Money {
  return Object.freeze({ ...money });
}

/**
 * Identifies the channel through which a Purchase was registered.
 * This represents registration provenance, not the provenance of its location.
 */
export const PurchaseSource = {
  NFC_E: 'NFC_E',
  WEBSITE: 'WEBSITE',
  MANUAL: 'MANUAL',
} as const;

export type PurchaseSource =
  (typeof PurchaseSource)[keyof typeof PurchaseSource];

/**
 * Deliberate, immutable snapshot of the location stated or associated
 * with the transaction, preferably extracted from NFC-e when available.
 *
 * Unknown fields remain null and must never be inferred.
 * This snapshot is independent of the Merchant's current Catalog address.
 */
export interface PurchaseLocation {
  readonly street: string | null;
  readonly number: string | null;
  readonly complement: string | null;
  readonly district: string | null;
  readonly city: string | null;
  readonly state: string | null;
  readonly postalCode: string | null;
  readonly country: string | null;
}

// ===== ENTITY =====
export type PurchaseStatus = 'Draft' | 'Registered';

export interface PurchaseProps {
  id: PurchaseId;
  userId: UserId;
  merchantId: MerchantId;
  purchaseDate: Date;
  totalAmount: Money;
  source: PurchaseSource;
  createdAt: Date;
  location: PurchaseLocation | null;
  items: PurchaseItem[];
  status: PurchaseStatus;
}

/**
 * Aggregate Root representing a historical purchase.
 *
 * Preserves transaction facts and its historical location snapshot,
 * independently of the current Merchant profile in Catalog.
 */
export class Purchase {
  private constructor(
    public readonly id: PurchaseId,
    public readonly userId: UserId,
    public readonly merchantId: MerchantId,
    public readonly totalAmount: Money,
    public readonly source: PurchaseSource,
    private readonly _purchaseDate: Date,
    private readonly _createdAt: Date,
    private readonly _location: PurchaseLocation | null,
    private readonly _items: PurchaseItem[],
    private _status: PurchaseStatus
  ) {}

  /**
   * Creates a new Purchase aggregate with an initial Draft status.
   *
   * createdAt represents when the Purchase record was created in the system,
   * not when the transaction occurred.
   */
  public static create(
    id: PurchaseId,
    userId: UserId,
    merchantId: MerchantId,
    totalAmount: Money,
    source: PurchaseSource,
    purchaseDate: Date,
    location: PurchaseLocation | null = null,
    createdAt: Date = new Date()
  ): Purchase {
    // Validate aggregate identity
    if (!id || id.trim() === '') {
      throw new InsufficientPurchaseDataError(
        'Purchase ID is required'
      );
    }

    if (!userId || userId.trim() === '') {
      throw new InsufficientPurchaseDataError(
        'User ID is required'
      );
    }

    if (!merchantId || merchantId.trim() === '') {
      throw new InsufficientPurchaseDataError(
        'Merchant ID is required'
      );
    }
  
    // Validate total amount
    if (
      !Number.isFinite(totalAmount.value) ||
      totalAmount.value <= 0 ||
      !totalAmount.currency?.trim()
    ) {
      throw new InsufficientPurchaseDataError('A valid purchase total amount is required');
    }
  
    // Validate source
    if (!Object.values(PurchaseSource).includes(source)) {
      throw new InsufficientPurchaseDataError('A valid purchase source is required');
    }
  
    // Validate transaction and creation dates
    if (
      !(purchaseDate instanceof Date) ||
      Number.isNaN(purchaseDate.getTime())
    ) {
      throw new InsufficientPurchaseDataError('A valid purchase date is required');
    }
    if (
      !(createdAt instanceof Date) ||
      Number.isNaN(createdAt.getTime())
    ) {
      throw new InsufficientPurchaseDataError('A valid created at date is required');
    }
    return new Purchase(
      id,
      userId,
      merchantId,
      freezeMoney(totalAmount),
      source,
      new Date(purchaseDate.getTime()),
      new Date(createdAt.getTime()),
      location ? Object.freeze({ ...location }) : null,
      [],
      'Draft'
    );
  }

  /**
   * Reconstitutes an existing Purchase aggregate from persistence.
   * Restores its existing state without invoking creation behavior.
   */
  public static reconstitute(props: PurchaseProps): Purchase {
    return new Purchase(
      props.id,
      props.userId,
      props.merchantId,
      freezeMoney(props.totalAmount),
      props.source,
      new Date(props.purchaseDate.getTime()),
      new Date(props.createdAt.getTime()),
      props.location ? Object.freeze({ ...props.location }) : null,
      [...props.items],
      props.status
    );
  }

  public get purchaseDate(): Date {
    return new Date(this._purchaseDate.getTime());
  }
  
  public get createdAt(): Date {
    return new Date(this._createdAt.getTime());
  }

  public get location(): PurchaseLocation | null {
    return this._location;
  }

  /**
   * Exposes the Purchase items as a read-only collection.
   */
  public get items(): readonly PurchaseItem[] {
    return Object.freeze([...this._items]);
  }

  public get status(): PurchaseStatus {
    return this._status;
  }

  /**
   * Appends an item line to the Purchase while it is in Draft status.
   */
  public addItem(item: PurchaseItem): void {
    if (this._status === 'Registered') {
      throw new PurchaseAlreadyRegisteredError(
        'Cannot add items to a registered Purchase'
      );
    }

    if (
      item.unitPrice.currency !== this.totalAmount.currency ||
      item.totalPrice.currency !== this.totalAmount.currency
    ) {
      throw new InvalidPurchaseItemCurrencyError(
        'PurchaseItem currency must match the Purchase currency'
      );
    }

    this._items.push(item);
  }

  /**
   * Registers the Purchase after validating its required data.
   */
  public register(): void {
    if (this._status === 'Registered') {
      return;
    }
  
    if (this._items.length === 0) {
      throw new InsufficientPurchaseDataError(
        'Cannot register a Purchase without items'
      );
    }
  
    this._status = 'Registered';
  }
}
