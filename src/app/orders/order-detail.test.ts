import { signal } from '@angular/core';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { mapOrder, mapOrderItem, type OrderRow } from '../core/models/order.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { OrdersService } from '../core/orders.service.ts';
import { OrderDetail } from './order-detail.ts';

const row: OrderRow = {
  id: 'o1',
  customer_id: null,
  customer_name: 'Ana Pérez',
  customer_phone: null,
  channel_id: null,
  status: 'pending',
  notes: 'Entregar por la tarde',
  subtotal: 25,
  commission_total: 2.5,
  total: 25,
  created_at: '2026-02-03T10:00:00Z',
  updated_at: '2026-02-03T10:00:00Z',
};

const item = mapOrderItem({
  id: 'i1',
  order_id: 'o1',
  product_id: null,
  product_name: 'Camiseta',
  unit_price: 12.5,
  quantity: 2,
  commission_amount: 2.5,
  created_at: '2026-02-03T10:00:00Z',
});

function syncStub(online = true) {
  return {
    online: signal(online),
    pending: signal(0),
    start: vi.fn(async () => undefined),
    flush: vi.fn(async () => undefined),
    syncAll: vi.fn(async () => online),
  };
}

function serviceStub() {
  return {
    get: vi.fn(async () => ({ ...mapOrder(row), items: [item] })),
    updateStatus: vi.fn(async () => undefined),
  };
}

test('muestra cliente, items, notas y totales', async () => {
  await render(OrderDetail, {
    inputs: { orderId: 'o1' },
    providers: [
      { provide: OrdersService, useValue: serviceStub() },
      { provide: SyncService, useValue: syncStub() },
    ],
  });

  expect(await screen.findByText('Ana Pérez')).toBeTruthy();
  expect(screen.getByText('Camiseta')).toBeTruthy();
  expect(screen.getByText('2 × $12.50 = $25.00')).toBeTruthy();
  expect(screen.getByText('Entregar por la tarde')).toBeTruthy();
  expect(screen.getAllByText('$25.00').length).toBeGreaterThan(0);
});

test('solo ofrece los cambios permitidos y guarda el elegido', async () => {
  const service = serviceStub();
  await render(OrderDetail, {
    inputs: { orderId: 'o1' },
    providers: [
      { provide: OrdersService, useValue: service },
      { provide: SyncService, useValue: syncStub() },
    ],
  });

  await screen.findByText('Ana Pérez');
  expect(screen.getByRole('button', { name: 'Enviado a proveedor' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Cancelado' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Entregado' })).toBeNull();

  await userEvent
    .setup()
    .press(screen.getByRole('button', { name: 'Enviado a proveedor' }));

  expect(service.updateStatus).toHaveBeenCalledWith('o1', 'sent_to_supplier');
  expect(await screen.findByText('Estado guardado. Se enviará al volver la red.')).toBeTruthy();
});

test('avisa cuando no hay conexión', async () => {
  await render(OrderDetail, {
    inputs: { orderId: 'o1' },
    providers: [
      { provide: OrdersService, useValue: serviceStub() },
      { provide: SyncService, useValue: syncStub(false) },
    ],
  });

  expect(await screen.findByText('Sin conexión')).toBeTruthy();
});
