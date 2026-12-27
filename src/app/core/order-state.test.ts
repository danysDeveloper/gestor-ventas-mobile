import { expect, test } from 'vitest';
import type { OrderStatus } from './models/order.model.ts';
import { ORDER_STATUS_LABELS, ORDER_TRANSITIONS, canTransition } from './order-state.ts';

const ALL: OrderStatus[] = [
  'pending',
  'sent_to_supplier',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

test('permite solo las transiciones del flujo', () => {
  expect(canTransition('pending', 'sent_to_supplier')).toBe(true);
  expect(canTransition('sent_to_supplier', 'shipped')).toBe(true);
  expect(canTransition('shipped', 'delivered')).toBe(true);
  expect(canTransition('delivered', 'returned')).toBe(true);
  expect(canTransition('pending', 'delivered')).toBe(false);
  expect(canTransition('delivered', 'cancelled')).toBe(false);
  expect(canTransition('cancelled', 'pending')).toBe(false);
  expect(canTransition('returned', 'pending')).toBe(false);
});

test('cancelled y returned son terminales', () => {
  expect(ORDER_TRANSITIONS.cancelled).toEqual([]);
  expect(ORDER_TRANSITIONS.returned).toEqual([]);
});

test('cada estado tiene etiqueta en español', () => {
  for (const status of ALL) expect(ORDER_STATUS_LABELS[status]).toBeTruthy();
  expect(ORDER_STATUS_LABELS.pending).toBe('Pendiente');
  expect(ORDER_STATUS_LABELS.sent_to_supplier).toBe('Enviado a proveedor');
  expect(ORDER_STATUS_LABELS.shipped).toBe('Enviado');
  expect(ORDER_STATUS_LABELS.delivered).toBe('Entregado');
  expect(ORDER_STATUS_LABELS.cancelled).toBe('Cancelado');
  expect(ORDER_STATUS_LABELS.returned).toBe('Devuelto');
});
