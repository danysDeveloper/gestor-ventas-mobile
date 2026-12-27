import { Injectable, inject } from '@angular/core';
import {
  mapOrder,
  mapOrderItem,
  type Order,
  type OrderRow,
  type OrderStatus,
  type OrderWithItems,
} from './models/order.model.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';

/**
 * Pedidos con réplica local: primero sincroniza, y siempre lee de SQLite.
 * El cambio de estado se guarda al momento y se envía cuando hay red.
 */
@Injectable({ providedIn: 'root' })
export class OrdersService {
  private readonly local = inject(SqliteStore);
  private readonly sync = inject(SyncService);

  async list(): Promise<Order[]> {
    const online = await this.sync.syncAll();
    const rows = await this.local.getOrders();
    if (rows.length === 0 && !online) throw new Error('offline');

    return rows
      .map(mapOrder)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async get(id: string): Promise<OrderWithItems | null> {
    const online = await this.sync.syncAll();
    const [row, items] = await Promise.all([
      this.local.getOrder(id),
      this.local.getOrderItems(id),
    ]);
    if (!row && !online) throw new Error('offline');
    if (!row) return null;

    return { ...mapOrder(row), items: items.map(mapOrderItem) };
  }

  /** Guarda el nuevo estado y lo encola; se envía ahora o al volver la red. */
  async updateStatus(id: string, status: OrderStatus): Promise<void> {
    const updatedAt = new Date().toISOString();
    await this.local.updateOrderStatus(id, status, updatedAt);
    await this.local.enqueue('order_status', { orderId: id, status }, updatedAt);
    await this.sync.flush();
  }
}
