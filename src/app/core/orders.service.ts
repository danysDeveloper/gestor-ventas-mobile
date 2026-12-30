import { Injectable, inject } from '@angular/core';
import { calculateLineCommission } from './commission.ts';
import {
  computeOrderTotals,
  mapOrder,
  mapOrderItem,
  type Order,
  type OrderInput,
  type OrderItemRow,
  type OrderItemWriteRow,
  type OrderRow,
  type OrderStatus,
  type OrderWithItems,
  type OrderWriteRow,
} from './models/order.model.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';
import { supabase } from './supabase.client.ts';

/**
 * Pedidos con réplica local: primero sincroniza, y siempre lee de SQLite.
 * El cambio de estado se guarda al momento y se envía cuando hay red.
 */
@Injectable({ providedIn: 'root' })
export class OrdersService {
  private readonly local = inject(SqliteStore);
  private readonly sync = inject(SyncService);

  /** Pedidos de la copia local, sin tocar la red. */
  async cached(): Promise<Order[]> {
    const rows = await this.local.getOrders();
    return rows.map(mapOrder).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async list(): Promise<Order[]> {
    const online = await this.sync.syncAll();
    const orders = await this.cached();
    if (orders.length === 0 && !online) throw new Error('offline');
    return orders;
  }

  /** Pedido e ítems de la copia local, sin tocar la red. */
  async cachedGet(id: string): Promise<OrderWithItems | null> {
    const [row, items] = await Promise.all([
      this.local.getOrder(id),
      this.local.getOrderItems(id),
    ]);
    if (!row) return null;
    return { ...mapOrder(row), items: items.map(mapOrderItem) };
  }

  async get(id: string): Promise<OrderWithItems | null> {
    const online = await this.sync.syncAll();
    const order = await this.cachedGet(id);
    if (!order && !online) throw new Error('offline');
    return order;
  }

  /**
   * Crea el pedido `pending` con sus ítems y la comisión de cada ítem.
   * Necesita red y copia el resultado a SQLite para verlo al momento.
   */
  async create(input: OrderInput): Promise<Order> {
    if (input.items.length === 0) throw new Error('El pedido no tiene ítems');

    const lines = input.items.map((item) => ({
      ...item,
      commissionAmount: calculateLineCommission(item, item.unitPrice, item.quantity),
    }));
    const totals = computeOrderTotals(lines);

    const orderRow: OrderWriteRow = {
      customer_id: input.customerId ?? null,
      customer_name: input.customerName.trim(),
      customer_phone: input.customerPhone?.trim() || null,
      channel_id: input.channelId ?? null,
      notes: input.notes?.trim() || null,
      status: 'pending',
      subtotal: totals.subtotal,
      commission_total: totals.commissionTotal,
      total: totals.total,
    };
    const { data: created, error } = await supabase
      .from('orders')
      .insert(orderRow)
      .select('*')
      .single();
    if (error) throw error;

    const order = created as OrderRow;
    const itemRows: OrderItemWriteRow[] = lines.map((line) => ({
      order_id: order.id,
      product_id: line.productId ?? null,
      product_name: line.productName,
      unit_price: line.unitPrice,
      quantity: line.quantity,
      commission_amount: line.commissionAmount,
    }));
    const { data: items, error: itemsError } = await supabase
      .from('order_items')
      .insert(itemRows)
      .select('*');
    if (itemsError) throw itemsError;

    const inserted = (items ?? []) as OrderItemRow[];
    if (inserted.length > 0) {
      const { error: commissionsError } = await supabase.from('commissions').insert(
        inserted.map((row) => ({
          order_id: order.id,
          order_item_id: row.id,
          amount: Number(row.commission_amount),
          status: 'pending' as const,
        })),
      );
      if (commissionsError) throw commissionsError;
    }

    await this.local.putOrders([order]);
    await this.local.putOrderItems(inserted);
    return mapOrder(order);
  }

  /** Guarda el nuevo estado y lo encola; se envía ahora o al volver la red. */
  async updateStatus(id: string, status: OrderStatus): Promise<void> {
    const updatedAt = new Date().toISOString();
    await this.local.updateOrderStatus(id, status, updatedAt);
    await this.local.enqueue({ kind: 'order_status', data: { orderId: id, status } }, updatedAt);
    await this.sync.flush();
  }
}
