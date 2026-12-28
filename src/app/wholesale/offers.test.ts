import { render, screen } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import type { WholesaleOffer } from '../core/models/wholesale.model.ts';
import { WholesaleService } from '../core/wholesale.service.ts';
import { Offers } from './offers.ts';

const offer: WholesaleOffer = {
  id: 'w1',
  supplierId: 's1',
  supplierName: 'Textiles Ana',
  kind: 'normal',
  name: 'Camisetas',
  images: [],
  status: 'active',
  priceTiers: [{ minQuantity: 50, maxQuantity: 100, priceUsd: 0.85, priceCup: 10000 }],
  commissionTiers: [],
  commissionType: 'percent',
  commissionPercent: 10,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

test('muestra nombre, proveedor, tipo, estado y precio', async () => {
  const service = { list: vi.fn(async () => [offer]) };
  await render(Offers, { providers: [{ provide: WholesaleService, useValue: service }] });

  expect(await screen.findByText('Camisetas')).toBeTruthy();
  expect(screen.getByText('Textiles Ana')).toBeTruthy();
  // «Normal» sale en el filtro y en la etiqueta de la oferta.
  expect(screen.getAllByText('Normal').length).toBeGreaterThan(1);
  expect(screen.getByText('Activa')).toBeTruthy();
  expect(screen.getByText('0.85 USD / 10 000 CUP - De 50 a 100')).toBeTruthy();
});

test('informa cuando no hay ofertas', async () => {
  const service = { list: vi.fn(async () => []) };
  await render(Offers, { providers: [{ provide: WholesaleService, useValue: service }] });

  expect(await screen.findByText('No hay ofertas mayoristas')).toBeTruthy();
});

test('muestra el error de carga', async () => {
  const service = { list: vi.fn(async () => Promise.reject(new Error('sin red'))) };
  await render(Offers, { providers: [{ provide: WholesaleService, useValue: service }] });

  expect(await screen.findByText('No se pudieron cargar las ofertas')).toBeTruthy();
});
