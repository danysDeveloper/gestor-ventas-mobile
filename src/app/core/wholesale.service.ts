import { Injectable, inject } from '@angular/core';
import type { WholesaleOffer } from './models/wholesale.model.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';

/** Ofertas mayoristas de solo lectura, leídas de la réplica local. */
@Injectable({ providedIn: 'root' })
export class WholesaleService {
  private readonly local = inject(SqliteStore);
  private readonly sync = inject(SyncService);

  /** Ofertas activas y pausadas, ordenadas por nombre. */
  async list(): Promise<WholesaleOffer[]> {
    const online = await this.sync.syncAll();
    const rows = await this.local.getWholesaleOffers();
    if (rows.length === 0 && !online) throw new Error('offline');

    return rows.sort((a, b) => a.name.localeCompare(b.name));
  }

  async get(id: string): Promise<WholesaleOffer | null> {
    const online = await this.sync.syncAll();
    const offer = await this.local.getWholesaleOffer(id);
    if (!offer && !online) throw new Error('offline');
    return offer;
  }
}
