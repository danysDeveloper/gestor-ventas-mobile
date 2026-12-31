import { Injectable, inject } from '@angular/core';
import {
  isValidFollowUpDate,
  mapFollowUp,
  sortFollowUps,
  toFollowUpRow,
  type FollowUp,
  type FollowUpInput,
  type FollowUpRow,
  type FollowUpStatus,
} from './models/follow-up.model.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';
import { supabase } from './supabase.client.ts';

/**
 * Seguimientos: lectura de la réplica local y alta/edición/borrado en
 * Supabase. Las escrituras necesitan red (como el resto de altas).
 */
@Injectable({ providedIn: 'root' })
export class FollowUpService {
  private readonly local = inject(SqliteStore);
  private readonly sync = inject(SyncService);

  /** Seguimientos no eliminados de la copia local, sin tocar la red. */
  async cached(): Promise<FollowUp[]> {
    const rows = await this.local.getFollowUps();
    return sortFollowUps(rows.filter((row) => !row.deletedAt));
  }

  async list(): Promise<FollowUp[]> {
    const online = await this.sync.syncAll();
    const items = await this.cached();
    if (items.length === 0 && !online) throw new Error('offline');
    return items;
  }

  /** Seguimiento de la copia local, sin tocar la red. */
  async cachedGet(id: string): Promise<FollowUp | null> {
    const rows = await this.local.getFollowUps();
    const found = rows.find((row) => row.id === id);
    return found && !found.deletedAt ? found : null;
  }

  async get(id: string): Promise<FollowUp | null> {
    const online = await this.sync.syncAll();
    const item = await this.cachedGet(id);
    if (!item && !online) throw new Error('offline');
    return item;
  }

  /** Crea el seguimiento en Supabase y lo copia a SQLite. */
  async create(input: FollowUpInput): Promise<FollowUp> {
    this.validate(input);
    const { data, error } = await supabase
      .from('follow_ups')
      .insert(toFollowUpRow(input))
      .select('*')
      .single();
    if (error) throw error;

    const followUp = mapFollowUp(data as FollowUpRow);
    await this.local.putFollowUps([followUp]);
    return followUp;
  }

  /** Actualiza el seguimiento en Supabase y lo copia a SQLite. */
  async update(id: string, input: FollowUpInput): Promise<FollowUp> {
    this.validate(input);
    const { data, error } = await supabase
      .from('follow_ups')
      .update({ ...toFollowUpRow(input), updated_at: new Date().toISOString() })
      .eq('id', id)
      .is('deleted_at', null)
      .select('*')
      .single();
    if (error) throw error;

    const followUp = mapFollowUp(data as FollowUpRow);
    await this.local.putFollowUps([followUp]);
    return followUp;
  }

  /** Cambia solo el estado del seguimiento. */
  async setStatus(id: string, status: FollowUpStatus): Promise<FollowUp> {
    const { data, error } = await supabase
      .from('follow_ups')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .is('deleted_at', null)
      .select('*')
      .single();
    if (error) throw error;

    const followUp = mapFollowUp(data as FollowUpRow);
    await this.local.putFollowUps([followUp]);
    return followUp;
  }

  /** Borrado lógico del seguimiento. */
  async remove(id: string): Promise<void> {
    const { data, error } = await supabase
      .from('follow_ups')
      .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', id)
      .is('deleted_at', null)
      .select('*')
      .single();
    if (error) throw error;

    await this.local.putFollowUps([mapFollowUp(data as FollowUpRow)]);
  }

  private validate(input: FollowUpInput): void {
    if (!input.customerName.trim()) throw new Error('El nombre del cliente es obligatorio');
    if (input.nextContactDate && !isValidFollowUpDate(input.nextContactDate)) {
      throw new Error('La fecha de próximo contacto no es válida (usa AAAA-MM-DD)');
    }
  }
}
