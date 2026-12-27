/**
 * Máquina de estados de pedidos. Funciones puras, testeables sin Angular.
 * Misma reglas que la web:
 * - Avance: pending → sent_to_supplier → shipped → delivered.
 * - `cancelled` desde cualquier estado excepto delivered/cancelled/returned.
 * - `returned` solo desde shipped/delivered.
 * - `cancelled` y `returned` son terminales.
 */
import type { OrderStatus } from './models/order.model.ts';

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['sent_to_supplier', 'cancelled'],
  sent_to_supplier: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

/** true si la transición `from → to` está permitida. */
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pendiente',
  sent_to_supplier: 'Enviado a proveedor',
  shipped: 'Enviado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
  returned: 'Devuelto',
};

/** Estados en orden de flujo. */
export const ORDER_FLOW: OrderStatus[] = [
  'pending',
  'sent_to_supplier',
  'shipped',
  'delivered',
];
