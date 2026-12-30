import { Injectable, inject } from '@angular/core';
import type { WholesaleOffer } from './models/wholesale.model.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';

/** Ofertas mayoristas de solo lectura, leídas de la réplica local. */
@Injectable({ providedIn: 'root' })
export class WholesaleService {
  private readonly local = inject(SqliteStore);
  private readonly sync = inject(SyncService);

  /** Ofertas activas y pausadas de la copia local, sin tocar la red. */
  async cached(): Promise<WholesaleOffer[]> {
    const rows = await this.local.getWholesaleOffers();
    return rows.sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Ofertas activas y pausadas, ordenadas por nombre. */
  async list(): Promise<WholesaleOffer[]> {
    const online = await this.sync.syncAll();
    const offers = await this.cached();
    if (offers.length === 0 && !online) throw new Error('offline');
    return offers;
  }

  /** Oferta de la copia local, sin tocar la red. */
  async cachedGet(id: string): Promise<WholesaleOffer | null> {
    return this.local.getWholesaleOffer(id);
  }

  async get(id: string): Promise<WholesaleOffer | null> {
    const online = await this.sync.syncAll();
    const offer = await this.cachedGet(id);
    if (!offer && !online) throw new Error('offline');
    return offer;
  }
}
