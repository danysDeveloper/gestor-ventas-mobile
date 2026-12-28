import { signal } from '@angular/core';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { CatalogService } from '../core/catalog.service.ts';
import { CustomersService } from '../core/customers.service.ts';
import { DirectoryService } from '../core/directory.service.ts';
import { mapProduct, type ProductRow } from '../core/models/product.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { OrdersService } from '../core/orders.service.ts';
import { OrderForm } from './order-form.ts';

const row: ProductRow = {
  id: 'p1',
  sku: 'SKU-1',
  name: 'Camiseta',
  description: null,
  images: [],
  price: 12.5,
  supplier_id: null,
  supplier_cost: null,
  commission_type: 'percent',
  commission_value: 10,
  stock: null,
  status: 'published',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function providers(create = vi.fn(async () => ({}))) {
  return [
    { provide: OrdersService, useValue: { create } },
    { provide: CatalogService, useValue: { list: vi.fn(async () => [mapProduct(row)]) } },
    { provide: CustomersService, useValue: { list: vi.fn(async () => []) } },
    { provide: DirectoryService, useValue: { list: vi.fn(async () => []) } },
    {
      provide: SyncService,
      useValue: { online: signal(true), pending: signal(0), syncing: signal(false) },
    },
  ];
}

test('pide cliente e ítems antes de crear', async () => {
  const create = vi.fn(async () => ({}));
  await render(OrderForm, { providers: providers(create) });

  await userEvent.setup().press(screen.getByTestId('order-form-save'));

  expect(await screen.findByText('Elige un cliente o escribe el nombre')).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});

test('agrega un producto y muestra su comisión y su total', async () => {
  await render(OrderForm, { providers: providers() });

  await screen.findByTestId('order-product-p1');
  await userEvent.setup().press(screen.getByTestId('order-product-p1'));

  expect(await screen.findByText('Comisión: $1.25 · Línea: $12.50')).toBeTruthy();
});
