import { inject, Injectable } from '@angular/core';
import type { CustomerRow } from './models/order.model.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';
import { supabase } from './supabase.client.ts';

export interface CustomerInput {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
}

/** Clientes de la réplica local; el alta va a Supabase y se copia al teléfono. */
@Injectable({ providedIn: 'root' })
export class CustomersService {
  private readonly local = inject(SqliteStore);
  private readonly sync = inject(SyncService);

  /** Clientes de la copia local, sin tocar la red. */
  async cached(): Promise<CustomerRow[]> {
    const rows = await this.local.getCustomers();
    return [...rows].sort((a, b) => a.name.localeCompare(b.name));
  }

  async list(): Promise<CustomerRow[]> {
    const online = await this.sync.syncAll();
    const customers = await this.cached();
    if (customers.length === 0 && !online) throw new Error('offline');
    return customers;
  }

  /** Crea el cliente en Supabase y lo copia a SQLite. Necesita red. */
  async create(input: CustomerInput): Promise<CustomerRow> {
    const { data, error } = await supabase
      .from('customers')
      .insert({
        name: input.name.trim(),
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        address: input.address?.trim() || null,
        notes: input.notes?.trim() || null,
      })
      .select('*')
      .single();
    if (error) throw error;

    const row = data as CustomerRow;
    await this.local.putCustomers([row]);
    return row;
  }
}
