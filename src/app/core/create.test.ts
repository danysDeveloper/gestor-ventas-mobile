import { expect, test } from 'vitest';
import { calculateLineCommission } from './commission.ts';
import { parseNumber, todayIso } from './forms.ts';
import { computeOrderTotals } from './models/order.model.ts';
import { toProductRow } from './models/product.model.ts';

test('toProductRow limpia textos y no envía SKU ni imágenes', () => {
  const row = toProductRow({
    name: '  Camiseta  ',
    description: '  ',
    price: 12.5,
    commissionType: 'percent',
    commissionValue: 10,
    status: 'draft',
    channelIds: ['c1'],
  });

  expect(row).toEqual({
    name: 'Camiseta',
    description: null,
    price: 12.5,
    supplier_id: null,
    supplier_cost: null,
    commission_type: 'percent',
    commission_value: 10,
    stock: null,
    status: 'draft',
  });
  expect('sku' in row).toBe(false);
});

test('calculateLineCommission usa porcentaje o monto fijo', () => {
  expect(
    calculateLineCommission({ commissionType: 'percent', commissionValue: 10 }, 12.5, 2),
  ).toBe(2.5);
  expect(
    calculateLineCommission({ commissionType: 'fixed', commissionValue: 3 }, 12.5, 2),
  ).toBe(6);
});

test('computeOrderTotals suma líneas y comisiones', () => {
  const totals = computeOrderTotals([
    { unitPrice: 12.5, quantity: 2, commissionAmount: 2.5 },
    { unitPrice: 10.005, quantity: 1, commissionAmount: 1 },
  ]);

  expect(totals.subtotal).toBe(35.01);
  expect(totals.commissionTotal).toBe(3.5);
  expect(totals.total).toBe(35.01);
});

test('parseNumber acepta coma decimal y rechaza vacíos', () => {
  expect(parseNumber(' 12,5 ')).toBe(12.5);
  expect(parseNumber('')).toBeUndefined();
  expect(parseNumber('abc')).toBeUndefined();
});

test('todayIso usa el día local', () => {
  expect(todayIso(new Date(2026, 11, 28))).toBe('2026-12-28');
});
