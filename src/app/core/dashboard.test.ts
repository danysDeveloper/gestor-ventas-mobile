import { expect, test } from 'vitest';
import { summarize } from './dashboard.ts';
import type { Order } from './models/order.model.ts';
import type { Product } from './models/product.model.ts';
import type { Scammer } from './models/scammer.model.ts';
import type { WholesaleOffer } from './models/wholesale.model.ts';

const now = new Date(2026, 5, 15); // 15/06/2026

function order(overrides: Partial<Order>): Order {
  return {
    id: 'o1',
    customerName: 'Ana',
    status: 'pending',
    subtotal: 100,
    commissionTotal: 10,
    total: 100,
    createdAt: '2026-06-02T10:00:00Z',
    updatedAt: '2026-06-02T10:00:00Z',
    ...overrides,
  };
}

function product(overrides: Partial<Product>): Product {
  return {
    id: 'p1',
    sku: 'SKU-1',
    name: 'Producto',
    images: [],
    price: 10,
    commissionType: 'percent',
    commissionValue: 5,
    status: 'published',
    channelIds: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

test('suma solo el mes en curso', () => {
  const summary = summarize(
    [
      order({ id: 'a', total: 100, commissionTotal: 10 }),
      order({ id: 'b', total: 50, commissionTotal: 5, createdAt: '2026-05-31T23:00:00Z' }),
    ],
    [],
    [],
    [],
    now,
  );

  expect(summary.monthLabel).toBe('junio');
  expect(summary.salesMonth).toBe(100);
  expect(summary.commissionsMonth).toBe(10);
  expect(summary.ordersMonth).toBe(1);
});

test('los cancelados y devueltos no suman dinero pero sí cuentan como pedido', () => {
  const summary = summarize(
    [
      order({ id: 'a', status: 'cancelled', total: 90 }),
      order({ id: 'b', status: 'returned', total: 40 }),
      order({ id: 'c', status: 'delivered', total: 10 }),
    ],
    [],
    [],
    [],
    now,
  );

  expect(summary.salesMonth).toBe(10);
  expect(summary.ordersMonth).toBe(3);
});

test('cuenta pendientes, ofertas activas y reportes del mes', () => {
  const offers = [
    { id: 'w1', status: 'active' },
    { id: 'w2', status: 'paused' },
  ] as WholesaleOffer[];
  const scammers = [
    { reportedAt: '2026-06-01' },
    { reportedAt: '2026-05-01' },
  ] as Scammer[];

  const summary = summarize(
    [order({ status: 'pending' }), order({ id: 'b', status: 'shipped' })],
    [],
    offers,
    scammers,
    now,
  );

  expect(summary.pendingOrders).toBe(1);
  expect(summary.activeOffers).toBe(1);
  expect(summary.scammerReportsMonth).toBe(1);
});

test('stock bajo: solo publicados o pausados, los menores primero', () => {
  const summary = summarize(
    [],
    [
      product({ id: 'p1', stock: 4 }),
      product({ id: 'p2', stock: 1 }),
      product({ id: 'p3', stock: 30 }),
      product({ id: 'p4', stock: 2, status: 'draft' }),
      product({ id: 'p5' }),
    ],
    [],
    [],
    now,
  );

  expect(summary.lowStock.map((item) => item.id)).toEqual(['p2', 'p1']);
});

test('los pedidos recientes salen del más nuevo al más viejo', () => {
  const summary = summarize(
    [
      order({ id: 'old', createdAt: '2026-01-01T00:00:00Z' }),
      order({ id: 'new', createdAt: '2026-06-10T00:00:00Z' }),
      order({ id: 'miss', createdAt: '2026-06-09T00:00:00Z' }),
      order({ id: 'mid', createdAt: '2026-06-08T00:00:00Z' }),
    ],
    [],
    [],
    [],
    now,
  );

  expect(summary.recentOrders.map((item) => item.id)).toEqual(['new', 'miss', 'mid']);
});
