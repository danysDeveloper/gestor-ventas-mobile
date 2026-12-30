import { Injectable, inject } from '@angular/core';
import {
  mapScammer,
  normalizePhones,
  type Scammer,
  type ScammerRow,
} from './models/scammer.model.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';
import { supabase } from './supabase.client.ts';

export interface ScammerInput {
  name: string;
  /** Uno o más teléfonos, tal como los escribe el usuario. */
  phones: string[];
  address?: string;
  details?: string;
  reportedBy?: string;
}

/**
 * Reportes de estafadores: lectura de la réplica local y alta en Supabase.
 * Son datos personales de terceros: no se registran en logs ni se comparten.
 */
@Injectable({ providedIn: 'root' })
export class ScammerService {
  private readonly local = inject(SqliteStore);
  private readonly sync = inject(SyncService);

  /** Reportes de la copia local, sin tocar la red. */
  async cached(): Promise<Scammer[]> {
    const rows = await this.local.getScammers();
    return rows.sort(
      (a, b) =>
        b.reportedAt.localeCompare(a.reportedAt) || b.createdAt.localeCompare(a.createdAt),
    );
  }

  /** Reportes no eliminados, del más reciente al más antiguo. */
  async list(): Promise<Scammer[]> {
    const online = await this.sync.syncAll();
    const reports = await this.cached();
    if (reports.length === 0 && !online) throw new Error('offline');
    return reports;
  }

  /** Reporte de la copia local, sin tocar la red. */
  async cachedGet(id: string): Promise<Scammer | null> {
    const rows = await this.local.getScammers();
    return rows.find((row) => row.id === id) ?? null;
  }

  async get(id: string): Promise<Scammer | null> {
    const online = await this.sync.syncAll();
    const report = await this.cachedGet(id);
    if (!report && !online) throw new Error('offline');
    return report;
  }

  /**
   * Crea un reporte con los teléfonos normalizados y lo copia a SQLite.
   * Necesita nombre y al menos un teléfono válido.
   */
  async create(input: ScammerInput): Promise<Scammer> {
    const phones = input.phones.map((phone) => phone.trim()).filter((phone) => phone.length > 0);
    const normalized = normalizePhones(phones);
    if (!input.name.trim()) throw new Error('El nombre es obligatorio');
    if (normalized.length === 0) throw new Error('Escribe al menos un teléfono');
    if (normalized.some((phone) => !/^\d{6,15}$/.test(phone))) {
      throw new Error('Revisa los teléfonos: solo números, entre 6 y 15 dígitos');
    }

    const { data, error } = await supabase
      .from('scammers')
      .insert({
        name: input.name.trim(),
        phones,
        phones_normalized: normalized,
        address: input.address?.trim() || null,
        details: input.details?.trim() || null,
        reported_by: input.reportedBy?.trim() || null,
        reported_at: new Date().toISOString().slice(0, 10),
      })
      .select('*')
      .single();
    if (error) throw error;

    const scammer = mapScammer(data as ScammerRow);
    await this.local.putScammers([scammer]);
    return scammer;
  }
}
