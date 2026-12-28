import { render, screen } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { CatalogService } from '../core/catalog.service.ts';
import { mapProduct, type ProductRow } from '../core/models/product.model.ts';
import { ProductDetail } from './product-detail.ts';

const row: ProductRow = {
  id: 'p1',
  sku: 'SKU-1',
  name: 'Camiseta',
  description: 'Algodón suave',
  images: ['p1/foto.jpg'],
  price: 12.5,
  supplier_id: 's1',
  supplier_cost: 7,
  commission_type: 'percent',
  commission_value: 10,
  stock: 4,
  status: 'published',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

test('muestra datos, proveedor, canales y comisión', async () => {
  const catalog = {
    get: vi.fn(async () => ({
      product: mapProduct(row, ['c1']),
      supplierName: 'Textiles Ana',
      channelNames: ['WhatsApp', 'Facebook'],
      imageUrls: [],
    })),
  };
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: [{ provide: CatalogService, useValue: catalog }],
  });

  expect(await screen.findByText('Camiseta')).toBeTruthy();
  expect(screen.getByText('SKU: SKU-1')).toBeTruthy();
  expect(screen.getByText('Algodón suave')).toBeTruthy();
  expect(screen.getByText('Textiles Ana')).toBeTruthy();
  expect(screen.getByText('WhatsApp, Facebook')).toBeTruthy();
  expect(screen.getByText('$12.50')).toBeTruthy();
  expect(screen.getByText('10%')).toBeTruthy();
  expect(screen.getByText('4')).toBeTruthy();
});

test('muestra el error de carga', async () => {
  const catalog = { get: vi.fn(async () => Promise.reject(new Error('sin red'))) };
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: [{ provide: CatalogService, useValue: catalog }],
  });

  expect(await screen.findByText('No se pudo cargar el producto')).toBeTruthy();
});
