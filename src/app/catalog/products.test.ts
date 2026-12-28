import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { CatalogService } from '../core/catalog.service.ts';
import { mapProduct, type ProductRow } from '../core/models/product.model.ts';
import { Products } from './products.ts';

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

test('muestra nombre, SKU, precio y estado', async () => {
  const catalog = { list: vi.fn(async () => [mapProduct(row)]) };
  await render(Products, { providers: [{ provide: CatalogService, useValue: catalog }] });

  expect(await screen.findByText('Camiseta')).toBeTruthy();
  expect(screen.getByText('SKU-1')).toBeTruthy();
  expect(screen.getByText('$12.50')).toBeTruthy();
  expect(screen.getByText('Publicado')).toBeTruthy();
});

test('el chip de stock bajo filtra la lista', async () => {
  const catalog = {
    list: vi.fn(async () => [
      mapProduct(row),
      mapProduct({ ...row, id: 'p2', sku: 'SKU-2', name: 'Gorra', stock: 2 }),
    ]),
  };
  await render(Products, { providers: [{ provide: CatalogService, useValue: catalog }] });

  await screen.findByText('Gorra');
  await userEvent.setup().press(screen.getByTestId('chip-low'));

  expect(screen.getByText('Gorra')).toBeTruthy();
  expect(screen.queryByText('Camiseta')).toBeNull();
});

test('informa cuando no hay productos', async () => {
  const catalog = { list: vi.fn(async () => []) };
  await render(Products, { providers: [{ provide: CatalogService, useValue: catalog }] });

  expect(await screen.findByText('No hay productos')).toBeTruthy();
});

test('permite reintentar cuando falla la carga', async () => {
  const catalog = {
    list: vi.fn().mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce([mapProduct(row)]),
  };
  await render(Products, { providers: [{ provide: CatalogService, useValue: catalog }] });

  expect(await screen.findByText('No se pudieron cargar los productos')).toBeTruthy();
  await userEvent.setup().press(screen.getByRole('button', { name: 'Reintentar' }));

  expect(await screen.findByText('Camiseta')).toBeTruthy();
});
