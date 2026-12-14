
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';

import { RegisterPurchaseUseCase } from '../application/use-cases/RegisterPurchaseUseCase.js';
import { FakeIdGenerator } from './support/FakeIdGenerator.js';
import { InMemoryPurchaseRepository } from './support/InMemoryPurchaseRepository.js';
import type {
  RegisterPurchaseInputDTO,
  RegisterPurchaseOutputDTO,
} from '../application/dtos/RegisterPurchaseDTO.js';

import type { UserId } from '../domain/entities/Purchase.js';

const feature = await loadFeature('./src/purchase-context/specs/register_purchase.feature');

// Test Harness State Container (Isolated per scenario run)
describeFeature(feature, ({ BeforeEachScenario, Background, Scenario }) => {
  let purchaseRepository: InMemoryPurchaseRepository;
  let idGenerator: FakeIdGenerator;
  let useCase: RegisterPurchaseUseCase;
  let inputDTO: RegisterPurchaseInputDTO;
  let executionResult!: RegisterPurchaseOutputDTO;
  let executionError: unknown;

  // Test-only trusted execution context.
  // In a real application, this would be provided by the authentication layer,
  // not by the client-controlled registration DTO.
  const userId = 'user-test-123' as UserId;

  // Clean state before every single scenario runs
  BeforeEachScenario(() => {
    purchaseRepository = new InMemoryPurchaseRepository();
    idGenerator = new FakeIdGenerator();
    useCase = new RegisterPurchaseUseCase(
      purchaseRepository,
      idGenerator
    );
    executionError = null;
  });

  Background(({ Given, And }) => {
    Given('the merchant ID {string} is provided', async (ctx, merchantId: string) => {
      // In a modular monolith, the Purchase Context receives an opaque MerchantId.
      // Merchant existence and identity validation belong to the Catalog Context.
      // No direct Catalog dependency or database setup is required here.
    });

    And('the purchase has a valid transaction date', async () => {
      // The transaction date is prepared as part of the Purchase registration input.
      // Date validation is handled at the application/domain boundary.
    });
  });

  Scenario('Successfully register a purchase', ({ And, When, Then }) => {
    When(
      'I register a purchase at merchant {string} with today\'s date',
      async (ctx, merchantId: string) => {
        // Preparing the official data contract (DTO) that our application Use Case receives.
        // Product identity resolution is intentionally not part of Purchase registration.
        inputDTO = {
          merchantId,
          purchaseDate: new Date(),
          source: 'MANUAL',
          totalAmount: {
            value: 13.50,
            currency: 'BRL',
          },
          items: [],
        };
      }
    );

    And(
      'I add an item described as {string} with quantity {int} UNIT, unit price {number} BRL and total price {number} BRL',
      async (
        ctx,
        description: string,
        quantity: number,
        unitPrice: number,
        totalPrice: number
      ) => {
        // PurchaseItems record the original receipt description and monetary values.
        // Product matching is not required for the item to be registered.
        inputDTO.items.push({
          originalDescription: description,
          quantity: {
            amount: quantity,
            unit: 'UNIT',
          },
          unitPrice: {
            value: unitPrice,
            currency: 'BRL',
          },
          totalPrice: {
            value: totalPrice,
            currency: 'BRL',
          },
        });
      }
    );

    And('the purchase receipt total is {number} BRL', async (ctx, totalAmount: number) => {
      // The receipt total is recorded as supplied.
      // Purchase does not recalculate the receipt total from its line items.
      inputDTO.totalAmount = {
        value: totalAmount,
        currency: 'BRL',
      };
    });

    // The single execution trigger point for the production Use Case
    Then('the purchase should be successfully registered', async () => {
      executionResult = await useCase.execute(inputDTO, userId);

      // If the execution failed unexpectedly, the assertion below will fail.
      expect(executionResult).toBeDefined();
    });

    And('the purchase total amount should be {number} BRL', async (ctx, expectedTotal: number) => {
      // Checking the monetary value returned by the application Use Case.
      expect(executionResult.totalAmount.value).toBe(expectedTotal);
      expect(executionResult.totalAmount.currency).toBe('BRL');
    });

    And('the purchase status should be {string}', async (ctx, expectedStatus: string) => {
      // Checking the resulting Purchase lifecycle state.
      expect(executionResult.status).toBe(expectedStatus);
    });
  });

  Scenario('Reject a purchase item with an invalid unit price', ({ And, When, Then }) => {
    When('I register a purchase at merchant {string}', async (ctx, merchantId: string) => {
      // Preparing the official data contract for the validation scenario.
      inputDTO = {
        merchantId,
        purchaseDate: new Date(),
        source: 'MANUAL',
        totalAmount: {
          value: 1.00,
          currency: 'BRL',
        },
        items: [],
      };
    });

    And(
      'I add an item described as {string} with quantity {int} UNIT, unit price {number} BRL and total price {number} BRL',
      async (
        ctx,
        description: string,
        quantity: number,
        unitPrice: number,
        totalPrice: number
      ) => {
        // Intentionally preparing invalid domain input.
        // The PurchaseItem factory is expected to reject a unit price of zero.
        inputDTO.items.push({
          originalDescription: description,
          quantity: {
            amount: quantity,
            unit: 'UNIT',
          },
          unitPrice: {
            value: unitPrice,
            currency: 'BRL',
          },
          totalPrice: {
            value: totalPrice,
            currency: 'BRL',
          },
        });
      }
    );

    And('the purchase receipt total is {number} BRL', async (ctx, totalAmount: number) => {
      // The receipt total is independent of the unit-price validation being tested.
      inputDTO.totalAmount = {
        value: totalAmount,
        currency: 'BRL',
      };
    });

    Then('the purchase registration should be rejected', async () => {
      // Execute the Use Case and capture the expected domain validation failure.
      try {
        await useCase.execute(inputDTO, userId);
      } catch (error: unknown) {
        executionError = error;
      }

      expect(executionError).toBeDefined();
      expect(executionError).not.toBeNull();
    });

    And('the error should indicate that the unit price must be greater than zero', async () => {
      // Verifying the expected domain error message.
      expect(executionError).toBeInstanceOf(Error);
      const error = executionError as Error;
      expect(error.message).toBe(
        'The unit price of the product must be a finite number greater than zero'
      );
    });
  });
});
