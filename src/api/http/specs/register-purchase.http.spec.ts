import { describe, expect, it, vi } from 'vitest';

import type {
  AuthenticatedPrincipal,
  IAuthenticator,
} from '../../../shared-kernel/application/ports/IAuthenticator.js';

import type {
  IIdGenerator,
} from '../../../purchase-context/application/ports/IIdGenerator.js';

import type {
  PurchaseId,
  UserId,
} from '../../../purchase-context/domain/entities/Purchase.js';

import type {
  RegisterPurchaseOutputDTO,
} from '../../../purchase-context/application/dtos/RegisterPurchaseDTO.js';

import {
  RegisterPurchaseUseCase,
} from '../../../purchase-context/application/use-cases/RegisterPurchaseUseCase.js';

import {
  InMemoryPurchaseRepository,
} from '../../../purchase-context/specs/support/InMemoryPurchaseRepository.js';

import { createApp } from '../app.js';

class FakeAuthenticator implements IAuthenticator {
  public async authenticate(
    headers: Headers
  ): Promise<AuthenticatedPrincipal | null> {
    if (
      headers.get('cookie') !==
      'session=valid-session'
    ) {
      return null;
    }

    return {
      userId: 'user-123',
    };
  }
}

class FakeIdGenerator implements IIdGenerator {
  private counter = 0;

  public generate(): string {
    this.counter += 1;

    return `generated-id-${this.counter}`;
  }
}

const validPurchase = {
  merchantId: 'merchant-123',
  purchaseDate: '2026-12-16T10:30:00.000Z',
  source: 'MANUAL',
  totalAmount: {
    value: 25.5,
    currency: 'BRL',
  },
  items: [
    {
      originalDescription: 'Arroz 5kg',
      quantity: {
        amount: 1,
        unit: 'UNIT',
      },
      unitPrice: {
        value: 25.5,
        currency: 'BRL',
      },
      totalPrice: {
        value: 25.5,
        currency: 'BRL',
      },
    },
  ],
};

function setup() {
  const repository = new InMemoryPurchaseRepository();

  const useCase = new RegisterPurchaseUseCase(
    repository,
    new FakeIdGenerator()
  );

  const app = createApp({
    authenticator: new FakeAuthenticator(),
    registerPurchaseUseCase: useCase,
  });

  return { app, repository };
}

function createRequest(
  body: unknown,
  cookie?: string
) {
  return new Request(
    'http://localhost/api/v1/purchases',
    {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json',
        ...(cookie ? { cookie } : {}),
      },

      body: JSON.stringify(body),
    }
  );
}

describe('POST /api/v1/purchases', () => {
  it('registers a purchase for an authenticated user', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      createRequest(
        validPurchase,
        'session=valid-session'
      )
    );

    expect(response.status).toBe(201);

    const result = (await response.json()) as RegisterPurchaseOutputDTO;

    expect(result).toEqual({
      id: 'generated-id-1',
      totalAmount: {
        value: 25.5,
        currency: 'BRL',
      },
      status: 'Registered',
    });

    const purchase = await repository.findById(
      result.id as PurchaseId
    );

    expect(purchase).not.toBeNull();

    expect(purchase?.userId).toBe(
      'user-123' as UserId
    );
  });

  it('rejects a request without authentication', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      createRequest(validPurchase)
    );

    expect(response.status).toBe(401);

    expect(await response.json()).toEqual({
      error: 'Unauthorized',
    });

    const purchase = await repository.findById(
      'generated-id-1' as PurchaseId
    );

    expect(purchase).toBeNull();
  });

  it('rejects malformed JSON', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      new Request(
        'http://localhost/api/v1/purchases',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            cookie: 'session=valid-session',
          },
          body: '{ invalid json',
        }
      )
    );

    expect(response.status).toBe(400);

    const purchase = await repository.findById(
      'generated-id-1' as PurchaseId
    );

    expect(purchase).toBeNull();
  });

  it('rejects an invalid session', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      createRequest(
        validPurchase,
        'session=invalid-session'
      )
    );

    expect(response.status).toBe(401);

    const purchase = await repository.findById(
      'generated-id-1' as PurchaseId
    );

    expect(purchase).toBeNull();
  });

  it('authenticates before validating the request body', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      createRequest({})
    );

    expect(response.status).toBe(401);

    const purchase = await repository.findById(
      'generated-id-1' as PurchaseId
    );

    expect(purchase).toBeNull();
  });

  it('rejects an invalid request body', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      createRequest(
        {},
        'session=valid-session'
      )
    );

    expect(response.status).toBe(400);

    expect(await response.json()).toEqual({
      error: 'Invalid request body',
    });

    const purchase = await repository.findById(
      'generated-id-1' as PurchaseId
    );

    expect(purchase).toBeNull();
  });

  it('rejects a userId supplied in the request body', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      createRequest(
        {
          ...validPurchase,
          userId: 'another-user',
        },
        'session=valid-session'
      )
    );

    expect(response.status).toBe(400);

    const purchase = await repository.findById(
      'generated-id-1' as PurchaseId
    );

    expect(purchase).toBeNull();
  });

  it('normalizes optional location fields', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      createRequest(
        {
          ...validPurchase,
          location: {
            street: 'Rua das Flores',
            number: '123',
            city: 'São Paulo',
            state: 'SP',
          },
        },
        'session=valid-session'
      )
    );

    expect(response.status).toBe(201);

    const result = (await response.json()) as RegisterPurchaseOutputDTO;

    const purchase = await repository.findById(
      result.id as PurchaseId
    );

    expect(purchase?.location).toEqual({
      street: 'Rua das Flores',
      number: '123',
      complement: null,
      district: null,
      city: 'São Paulo',
      state: 'SP',
      postalCode: null,
      country: null,
    });
  });

  it('rejects a purchase without items through the domain', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      createRequest(
        {
          ...validPurchase,
          items: [],
        },
        'session=valid-session'
      )
    );

    expect(response.status).toBe(422);

    const purchase = await repository.findById(
      'generated-id-1' as PurchaseId
    );

    expect(purchase).toBeNull();
  });

  it('rejects a negative purchase total through the domain', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      createRequest(
        {
          ...validPurchase,
          totalAmount: {
            value: -10,
            currency: 'BRL',
          },
        },
        'session=valid-session'
      )
    );

    expect(response.status).toBe(422);

    const purchase = await repository.findById(
      'generated-id-1' as PurchaseId
    );

    expect(purchase).toBeNull();
  });

  it('rejects inconsistent item currencies', async () => {
    const { app, repository } = setup();

    const response = await app.request(
      createRequest(
        {
          ...validPurchase,
          items: [
            {
              ...validPurchase.items[0],
              totalPrice: {
                value: 25.5,
                currency: 'USD',
              },
            },
          ],
        },
        'session=valid-session'
      )
    );

    expect(response.status).toBe(422);

    const purchase = await repository.findById(
      'generated-id-1' as PurchaseId
    );

    expect(purchase).toBeNull();
  });

  it('returns 500 when the authenticator fails', async () => {
    const { repository } = setup();

    const useCase = new RegisterPurchaseUseCase(
      repository,
      new FakeIdGenerator()
    );

    const app = createApp({
      authenticator: {
        async authenticate() {
          throw new Error('Authentication service unavailable');
        },
      },
      registerPurchaseUseCase: useCase,
    });

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    try {
      const response = await app.request(
        createRequest(validPurchase, 'session=valid-session')
      );

      expect(response.status).toBe(500);

      expect(await response.json()).toEqual({
        error: 'Internal server error',
      });

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Authentication service unavailable',
        })
      );

      const purchase = await repository.findById(
        'generated-id-1' as PurchaseId
      );

      expect(purchase).toBeNull();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });
});
