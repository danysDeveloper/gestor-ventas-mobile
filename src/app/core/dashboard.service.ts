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

  /** Resumen de la copia local, o null si todavía no hay datos. */
  async cached(): Promise<DashboardSummary | null> {
    const rows = await this.readLocal();
    const empty =
      rows.orderRows.length === 0 &&
      rows.productRows.length === 0 &&
      rows.offers.length === 0 &&
      rows.scammers.length === 0;
    return empty ? null : this.toSummary(rows);
  }

  async load(): Promise<DashboardSummary> {
    const online = await this.sync.syncAll();
    const rows = await this.readLocal();
    if (rows.orderRows.length === 0 && rows.productRows.length === 0 && !online) {
      throw new Error('offline');
    }

    return this.toSummary(rows);
  }

  private readLocal() {
    return Promise.all([
      this.local.getProducts(),
      this.local.getOrders(),
      this.local.getWholesaleOffers(),
      this.local.getScammers(),
    ]).then(([productRows, orderRows, offers, scammers]) => ({
      productRows,
      orderRows,
      offers,
      scammers,
    }));
  }

  private toSummary(rows: {
    productRows: Awaited<ReturnType<SqliteStore['getProducts']>>;
    orderRows: Awaited<ReturnType<SqliteStore['getOrders']>>;
    offers: Awaited<ReturnType<SqliteStore['getWholesaleOffers']>>;
    scammers: Awaited<ReturnType<SqliteStore['getScammers']>>;
  }): DashboardSummary {
    return summarize(
      rows.orderRows.map(mapOrder),
      rows.productRows.map((row) => mapProduct(row)),
      rows.offers,
      rows.scammers,
    );
  }
}
