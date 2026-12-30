import { render, screen } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { mapOrder, type OrderRow } from '../core/models/order.model.ts';
import { OrdersService } from '../core/orders.service.ts';
import { Orders } from './orders.ts';

const row: OrderRow = {
  id: 'o1',
  customer_id: null,
  customer_name: 'Ana Pérez',
  customer_phone: null,
  channel_id: null,
  status: 'shipped',
  notes: null,
  subtotal: 25,
  commission_total: 2.5,
  total: 25,
  created_at: '2026-02-03T10:00:00Z',
  updated_at: '2026-02-03T10:00:00Z',
};

test('muestra cliente, estado, total y fecha', async () => {
  const service = { list: vi.fn(async () => [mapOrder(row)]) };
  await render(Orders, { providers: [{ provide: OrdersService, useValue: service }] });

  expect(await screen.findByText('Ana Pérez')).toBeTruthy();
  expect(screen.getByText('Enviado')).toBeTruthy();
  expect(screen.getByText('03/02/2026')).toBeTruthy();
  expect(screen.getByText('$25.00')).toBeTruthy();
});

test('informa cuando no hay pedidos', async () => {
  const service = { list: vi.fn(async () => []) };
  await render(Orders, { providers: [{ provide: OrdersService, useValue: service }] });

  expect(await screen.findByText('No hay pedidos')).toBeTruthy();
});

test('muestra el error de carga', async () => {
  const service = { list: vi.fn(async () => Promise.reject(new Error('sin red'))) };
  await render(Orders, { providers: [{ provide: OrdersService, useValue: service }] });

  expect(await screen.findByText('No se pudieron cargar los pedidos')).toBeTruthy();
});

test('muestra la copia local al momento sin esperar a la red', async () => {
  let resolveList!: (orders: ReturnType<typeof mapOrder>[]) => void;
  const list = vi.fn(
    () =>
      new Promise<ReturnType<typeof mapOrder>[]>((resolve) => {
        resolveList = resolve;
      }),
  );
  const service = { cached: vi.fn(async () => [mapOrder(row)]), list };
  await render(Orders, { providers: [{ provide: OrdersService, useValue: service }] });

  expect(await screen.findByText('Ana Pérez')).toBeTruthy();
  resolveList([]);
});
