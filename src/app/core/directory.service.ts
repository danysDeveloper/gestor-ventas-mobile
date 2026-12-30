import { Injectable } from '@angular/core';
import { supabase } from './supabase.client.ts';
import { normalizeSupplierVales, type SupplierVale } from './vale.ts';

export type DirectoryKind = 'suppliers' | 'channels';

/** Fila de la lista: nombre y una línea de detalle. */
export interface DirectoryEntry {
  id: string;
  name: string;
  detail?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  notes?: string;
  /** Vales de WhatsApp del proveedor (vacío en canales). */
  vales?: SupplierVale[];
}

export interface DirectoryInput {
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  notes?: string;
  vales?: SupplierVale[];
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

    return ((data ?? []) as Record<string, unknown>[]).map((row) => {
      const entry: DirectoryEntry = {
        id: String(row['id']),
        name: text(row['name']) ?? '—',
        detail:
          kind === 'suppliers' ? text(row['phone']) ?? text(row['contact']) : text(row['description']),
      };
      if (kind === 'suppliers') {
        entry.contactName = text(row['contact_name']) ?? text(row['contact']);
        entry.phone = text(row['phone']);
        entry.email = text(row['email']);
        entry.notes = text(row['notes']);
        entry.vales = normalizeSupplierVales(row['vales']);
      }
      return entry;
    });
  }

  /** Crea un proveedor o un canal. Necesita red. */
  create(kind: DirectoryKind, input: DirectoryInput): Promise<DirectoryEntry> {
    return kind === 'suppliers' ? this.createSupplier(input) : this.createChannel(input);
  }

  /** Actualiza un proveedor, incluidos sus vales. Necesita red. */
  async updateSupplier(id: string, input: DirectoryInput): Promise<void> {
    const { error } = await supabase
      .from('suppliers')
      .update({
        name: input.name.trim(),
        contact_name: input.contactName?.trim() || null,
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        notes: input.notes?.trim() || null,
        vales: normalizeSupplierVales(input.vales),
      })
      .eq('id', id);
    if (error) throw error;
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
        vales: normalizeSupplierVales(input.vales),
      })
      .select('*')
      .single();
    if (error) throw error;

    const row = data as Record<string, unknown>;
    return {
      id: String(row['id']),
      name: text(row['name']) ?? input.name.trim(),
      detail: text(row['phone']) ?? text(row['contact']) ?? text(row['contact_name']),
      contactName: text(row['contact_name']) ?? undefined,
      phone: text(row['phone']),
      email: text(row['email']),
      notes: text(row['notes']),
      vales: normalizeSupplierVales(row['vales']),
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
