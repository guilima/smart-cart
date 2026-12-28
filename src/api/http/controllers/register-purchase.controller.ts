import type { RegisterPurchaseUseCase } from '../../../purchase-context/application/use-cases/RegisterPurchaseUseCase.js';
import type { UserId } from '../../../purchase-context/domain/entities/Purchase.js';

import type { AuthenticatedPrincipal } from '../../../shared-kernel/application/ports/IAuthenticator.js';
import type { RegisterPurchaseBody } from '../schemas/register-purchase.schema.js';

export function createRegisterPurchaseController(
  useCase: Pick<RegisterPurchaseUseCase, 'execute'>
) {
  return async (
    body: RegisterPurchaseBody,
    principal: AuthenticatedPrincipal
  ) => {
    const userId = principal.userId as UserId;

    return useCase.execute(
      {
        merchantId: body.merchantId,
        purchaseDate: new Date(body.purchaseDate),
        source: body.source,
        totalAmount: body.totalAmount,

        location: body.location
          ? {
              street: body.location.street,
              number: body.location.number,
              complement: body.location.complement ?? null,
              district: body.location.district ?? null,
              city: body.location.city,
              state: body.location.state,
              postalCode: body.location.postalCode ?? null,
              country: body.location.country ?? null,
            }
          : null,

        items: body.items.map((item) => ({
          originalDescription: item.originalDescription,
          merchantSku: item.merchantSku ?? null,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
        })),
      },
      userId
    );
  };
}
