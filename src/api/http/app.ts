import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { zValidator } from '@hono/zod-validator';

import type { RegisterPurchaseUseCase } from '../../purchase-context/application/use-cases/RegisterPurchaseUseCase.js';

import {
  InsufficientPurchaseDataError,
  InvalidPurchaseItemCurrencyError,
  InvalidUnitPriceError,
} from '../../purchase-context/domain/purchase.errors.js';

import type { IAuthenticator } from '../../shared-kernel/application/ports/IAuthenticator.js';

import {
  createRegisterPurchaseController,
} from './controllers/register-purchase.controller.js';

import {
  authenticationMiddleware,
  type AuthenticationVariables,
} from './middlewares/authentication.middleware.js';

import {
  registerPurchaseBodySchema,
} from './schemas/register-purchase.schema.js';

interface AppDependencies {
  authenticator: IAuthenticator;

  registerPurchaseUseCase: Pick<
    RegisterPurchaseUseCase,
    'execute'
  >;
}

export function createApp(
  dependencies: AppDependencies
) {
  const app = new Hono<{
    Variables: AuthenticationVariables;
  }>();

  const registerPurchase = createRegisterPurchaseController(
    dependencies.registerPurchaseUseCase
  );

  app.post(
    '/api/v1/purchases',

    authenticationMiddleware(
      dependencies.authenticator
    ),

    zValidator(
      'json',
      registerPurchaseBodySchema,
      (result, context) => {
        if (!result.success) {
          return context.json(
            { error: 'Invalid request body' },
            400
          );
        }
      }
    ),

    async (context) => {
      const body = context.req.valid('json');
      const principal = context.get('principal');

      const result = await registerPurchase(
        body,
        principal
      );

      return context.json(result, 201);
    }
  );

  app.onError((error, context) => {
    if (error instanceof HTTPException) {
      return error.getResponse();
    }

    if (
      error instanceof InsufficientPurchaseDataError ||
      error instanceof InvalidPurchaseItemCurrencyError ||
      error instanceof InvalidUnitPriceError
    ) {
      return context.json(
        { error: error.message },
        422
      );
    }

    console.error(error);

    return context.json(
      { error: 'Internal server error' },
      500
    );
  });

  return app;
}
