import { inject, Injectable } from '@angular/core';
import { summarize, type DashboardSummary } from './dashboard.ts';
import { mapOrder } from './models/order.model.ts';
import { mapProduct } from './models/product.model.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';

/** Lee la réplica local y devuelve el resumen del Inicio. */
@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly local = inject(SqliteStore);
  private readonly sync = inject(SyncService);

  async load(): Promise<DashboardSummary> {
    const online = await this.sync.syncAll();
    const [productRows, orderRows, offers, scammers] = await Promise.all([
      this.local.getProducts(),
      this.local.getOrders(),
      this.local.getWholesaleOffers(),
      this.local.getScammers(),
    ]);
    if (orderRows.length === 0 && productRows.length === 0 && !online) {
      throw new Error('offline');
    }

    return summarize(
      orderRows.map(mapOrder),
      productRows.map((row) => mapProduct(row)),
      offers,
      scammers,
    );
  }
}
