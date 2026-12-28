import { expect, test } from 'vitest';
import {
  STATUS_LABELS,
  commissionLabel,
  mapProduct,
  money,
  type ProductRow,
} from './product.model.ts';

const row: ProductRow = {
  id: 'p1',
  sku: 'SKU-1',
  name: 'Camiseta',
  description: '',
  images: null,
  price: '12.50',
  supplier_id: null,
  supplier_cost: '7',
  commission_type: 'percent',
  commission_value: '10',
  stock: null,
  status: 'published',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
};

test('mapea la fila a la entidad con números y sin nulos vacíos', () => {
  const product = mapProduct(row, ['c1']);

  expect(product.price).toBe(12.5);
  expect(product.supplierCost).toBe(7);
  expect(product.commissionValue).toBe(10);
  expect(product.description).toBeUndefined();
  expect(product.supplierId).toBeUndefined();
  expect(product.stock).toBeUndefined();
  expect(product.images).toEqual([]);
  expect(product.channelIds).toEqual(['c1']);
});

test('usa etiquetas y formatos del diseño', () => {
  expect(STATUS_LABELS.published).toBe('Publicado');
  expect(money(12.5)).toBe('$12.50');
  expect(money()).toBe('—');
  expect(commissionLabel({ commissionType: 'percent', commissionValue: 10 })).toBe('10%');
  expect(commissionLabel({ commissionType: 'fixed', commissionValue: 5 })).toBe('$5.00');
});
