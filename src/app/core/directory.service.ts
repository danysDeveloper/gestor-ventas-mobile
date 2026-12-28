import { Injectable } from '@angular/core';
import { supabase } from './supabase.client.ts';

export type DirectoryKind = 'suppliers' | 'channels';

/** Fila de la lista: nombre y una línea de detalle. */
export interface DirectoryEntry {
  id: string;
  name: string;
  detail?: string;
}

export interface DirectoryInput {
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  notes?: string;
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/**
 * Proveedores y canales de solo lectura, directo de Supabase.
 * No se replican en el teléfono, así que necesitan red.
 */
@Injectable({ providedIn: 'root' })
export class DirectoryService {
  async list(kind: DirectoryKind): Promise<DirectoryEntry[]> {
    const table = kind === 'suppliers' ? 'suppliers' : 'channels';
    const { data, error } = await supabase.from(table).select('*').order('name');
    if (error) throw error;

    return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
      id: String(row['id']),
      name: text(row['name']) ?? '—',
      detail: kind === 'suppliers' ? text(row['phone']) ?? text(row['contact']) : text(row['description']),
    }));
  }

  /** Crea un proveedor o un canal. Necesita red. */
  create(kind: DirectoryKind, input: DirectoryInput): Promise<DirectoryEntry> {
    return kind === 'suppliers' ? this.createSupplier(input) : this.createChannel(input);
  }

  private async createSupplier(input: DirectoryInput): Promise<DirectoryEntry> {
    const { data, error } = await supabase
      .from('suppliers')
      .insert({
        name: input.name.trim(),
        contact_name: input.contactName?.trim() || null,
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        notes: input.notes?.trim() || null,
      })
      .select('*')
      .single();
    if (error) throw error;

    const row = data as Record<string, unknown>;
    return {
      id: String(row['id']),
      name: text(row['name']) ?? input.name.trim(),
      detail: text(row['phone']) ?? text(row['contact']) ?? text(row['contact_name']),
    };
  }

  private async createChannel(input: DirectoryInput): Promise<DirectoryEntry> {
    const { data, error } = await supabase
      .from('channels')
      .insert({ name: input.name.trim(), notes: input.notes?.trim() || null })
      .select('*')
      .single();
    if (error) throw error;

    const row = data as Record<string, unknown>;
    return {
      id: String(row['id']),
      name: text(row['name']) ?? input.name.trim(),
      detail: text(row['description']),
    };
  }
}
