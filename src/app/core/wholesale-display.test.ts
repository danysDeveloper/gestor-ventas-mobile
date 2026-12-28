import { expect, test } from 'vitest';
import type { WholesaleOffer } from './models/wholesale.model.ts';
import { amountText, commissionText, priceLines, quantityText, rangeText } from './wholesale-display.ts';

function offer(overrides: Partial<WholesaleOffer> = {}): WholesaleOffer {
  return {
    id: 'w1',
    supplierId: 's1',
    supplierName: 'Textiles Ana',
    kind: 'normal',
    name: 'Camisetas',
    images: [],
    status: 'active',
    priceTiers: [],
    commissionTiers: [],
    commissionType: 'percent',
    commissionPercent: 10,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

test('formatea montos y cantidades como la web', () => {
  expect(amountText(0.85, 'USD')).toBe('0.85 USD');
  expect(amountText(10000, 'CUP')).toBe('10 000 CUP');
  expect(quantityText(1000)).toBe('1 000');
  expect(rangeText({ minQuantity: 50, maxQuantity: 100 })).toBe('De 50 a 100');
  expect(rangeText({ minQuantity: 101 })).toBe('De 101 en adelante');
});

test('una línea por escalón con precio en USD y CUP', () => {
  const lines = priceLines(
    offer({
      priceTiers: [
        { minQuantity: 50, maxQuantity: 100, priceUsd: 0.85, priceCup: 10000 },
        { minQuantity: 101, priceUsd: 0.8 },
      ],
    }),
  );

  expect(lines).toEqual([
    '0.85 USD / 10 000 CUP - De 50 a 100',
    '0.80 USD - De 101 en adelante',
  ]);
});

test('la comisión por compra mínima va en la línea de su escalón', () => {
  const lines = priceLines(
    offer({
      commissionType: 'fixed_min_purchase',
      commissionCurrency: 'USD',
      priceTiers: [{ minQuantity: 50, maxQuantity: 100, priceUsd: 1 }],
      commissionTiers: [{ minQuantity: 50, blockSize: 50, amount: 5 }],
    }),
  );

  expect(lines[0]).toBe('1.00 USD / 5.00 USD - De 50 a 100');
});

test('las ofertas de importación muestran el precio del contenedor', () => {
  const lines = priceLines(
    offer({ kind: 'import', containerPriceUsd: 1200, containerPriceCup: 300000 }),
  );

  expect(lines).toEqual(['1200.00 USD / 300 000 CUP - Contenedor']);
});

test('la comisión se escribe en una línea', () => {
  expect(commissionText(offer())).toBe('Comisión 10%');
  expect(
    commissionText(
      offer({ commissionType: 'per_unit', commissionUnitBasis: 'package', commissionFixedAmount: 1.5 }),
    ),
  ).toBe('Comisión 1.50 USD por empaque');
  expect(
    commissionText(offer({ commissionType: 'fixed_per_container', commissionFixedAmount: 20 })),
  ).toBe('Comisión 20.00 USD por contenedor');
  expect(commissionText(offer({ commissionType: 'fixed_min_purchase' }))).toBe('');
});
