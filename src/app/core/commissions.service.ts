import { Injectable } from '@angular/core';
import {
  isCommissionExcluded,
  mapCommissionEntry,
  type CommissionEntry,
  type CommissionJoinRow,
} from './models/commission.model.ts';
import { supabase } from './supabase.client.ts';

/**
 * Comisiones de solo lectura, directo de Supabase. La tabla no está en la
 * réplica del teléfono, así que la lista necesita conexión.
 */
@Injectable({ providedIn: 'root' })
export class CommissionsService {
  async list(): Promise<CommissionEntry[]> {
    const { data, error } = await supabase
      .from('commissions')
      .select(
        '*, order:orders(customer_name, status, created_at), wholesale_order:wholesale_orders(customer_name, status, created_at), reservation:import_reservations(customer_name, status, created_at), item:order_items(product_name), wholesale_item:wholesale_order_items(offer_name)',
      )
      .order('created_at', { ascending: false });
    if (error) throw error;

    return ((data ?? []) as CommissionJoinRow[])
      .map(mapCommissionEntry)
      .filter((entry) => !isCommissionExcluded(entry));
  }
}
