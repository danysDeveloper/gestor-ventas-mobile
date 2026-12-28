import { expect, test } from 'vitest';
import {
  lineTotal,
  mapOrder,
  mapOrderItem,
  shortDate,
  type OrderItemRow,
  type OrderRow,
} from './order.model.ts';
import { money } from './product.model.ts';

const orderRow: OrderRow = {
  id: 'o1',
  customer_id: null,
  customer_name: 'Ana',
  customer_phone: null,
  channel_id: 'c1',
  status: 'pending',
  notes: '',
  subtotal: '25.00',
  commission_total: '2.5',
  total: '25.00',
  created_at: '2026-02-03T10:00:00Z',
  updated_at: '2026-02-03T10:00:00Z',
};

const itemRow: OrderItemRow = {
  id: 'i1',
  order_id: 'o1',
  product_id: null,
  product_name: 'Camiseta',
  unit_price: '12.50',
  quantity: 2,
  commission_amount: '2.50',
  created_at: '2026-02-03T10:00:00Z',
};

test('mapea el pedido con números y campos opcionales vacíos', () => {
  const order = mapOrder(orderRow);

  expect(order.total).toBe(25);
  expect(order.subtotal).toBe(25);
  expect(order.commissionTotal).toBe(2.5);
  expect(order.customerId).toBeUndefined();
  expect(order.notes).toBeUndefined();
  expect(order.customerPhone).toBeUndefined();
  expect(order.channelId).toBe('c1');
});

test('mapea el item del pedido', () => {
  const item = mapOrderItem(itemRow);

  expect(item.unitPrice).toBe(12.5);
  expect(item.quantity).toBe(2);
  expect(item.commissionAmount).toBe(2.5);
  expect(item.productId).toBeUndefined();
});

test('calcula la línea y formatea importes y fechas', () => {
  expect(lineTotal({ unitPrice: 12.5, quantity: 2 })).toBe(25);
  expect(money(25)).toBe('$25.00');
  expect(shortDate('2026-02-03T10:00:00Z')).toBe('03/02/2026');
  expect(shortDate('no es fecha')).toBe('—');
});
