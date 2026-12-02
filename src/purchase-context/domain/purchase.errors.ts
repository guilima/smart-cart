export class InvalidUnitPriceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidUnitPriceError';
  }
}

export class InsufficientPurchaseDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InsufficientPurchaseDataError';
  }
}

export class InvalidPurchaseItemCurrencyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidPurchaseItemCurrencyError';
  }
}

export class PurchaseAlreadyRegisteredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PurchaseAlreadyRegisteredError';
  }
}