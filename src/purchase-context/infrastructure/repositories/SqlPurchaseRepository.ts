import type { Kysely } from 'kysely';

import type { Database } from '../../../shared-kernel/infrastructure/database/Database.js';
import type {
  IPurchaseRepository,
} from '../../domain/purchase.repository.js';
import type {
  Purchase,
  PurchaseId,
  MerchantId,
} from '../../domain/entities/Purchase.js';

import {
  toDomainPurchase,
  toPersistencePurchase,
  toPersistencePurchaseItem,
} from './mappers/PurchaseMapper.js';

export class SqlPurchaseRepository implements IPurchaseRepository {
  constructor(
    private readonly db: Kysely<Database>,
  ) {}

  async save(purchase: Purchase): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      const purchaseRow = toPersistencePurchase(purchase);
  
      await trx
        .insertInto('purchases')
        .values(purchaseRow)
        .onConflict((oc) =>
          oc.column('id').doUpdateSet({
            user_id: purchaseRow.user_id,
            merchant_id: purchaseRow.merchant_id,
            purchase_date: purchaseRow.purchase_date,
            total_amount: purchaseRow.total_amount,
            currency: purchaseRow.currency,
            status: purchaseRow.status,
            source: purchaseRow.source,
            street: purchaseRow.street,
            number: purchaseRow.number,
            complement: purchaseRow.complement,
            district: purchaseRow.district,
            city: purchaseRow.city,
            state: purchaseRow.state,
            postal_code: purchaseRow.postal_code,
            country: purchaseRow.country,
          }),
        )
        .execute();
  
      await trx
        .deleteFrom('purchase_items')
        .where('purchase_id', '=', purchase.id)
        .execute();
  
      if (purchase.items.length > 0) {
        await trx
          .insertInto('purchase_items')
          .values(
            purchase.items.map((item) =>
              toPersistencePurchaseItem(item, purchase.id),
            ),
          )
          .execute();
      }
    });
  }

  async findById(id: PurchaseId): Promise<Purchase | null> {
    const purchaseRow = await this.db
      .selectFrom('purchases')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  
    if (!purchaseRow) {
      return null;
    }
  
    const itemRows = await this.db
      .selectFrom('purchase_items')
      .selectAll()
      .where('purchase_id', '=', id)
      .execute();
  
    return toDomainPurchase(purchaseRow, itemRows);
  }

  async findByMerchantId(merchantId: MerchantId): Promise<Purchase[]> {
    const purchaseRows = await this.db
      .selectFrom('purchases')
      .selectAll()
      .where('merchant_id', '=', merchantId)
      .execute();
  
    if (purchaseRows.length === 0) {
      return [];
    }
  
    const purchaseIds = purchaseRows.map((purchase) => purchase.id);
  
    const itemRows = await this.db
      .selectFrom('purchase_items')
      .selectAll()
      .where('purchase_id', 'in', purchaseIds)
      .execute();
  
    const itemsByPurchaseId = new Map<string, typeof itemRows>();
  
    for (const item of itemRows) {
      const items = itemsByPurchaseId.get(item.purchase_id) ?? [];
      items.push(item);
      itemsByPurchaseId.set(item.purchase_id, items);
    }
  
    return purchaseRows.map((purchase) =>
      toDomainPurchase(
        purchase,
        itemsByPurchaseId.get(purchase.id) ?? [],
      ),
    );
  }
}