import { render, screen } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { CatalogService } from '../core/catalog.service.ts';
import type { WholesaleOffer } from '../core/models/wholesale.model.ts';
import { WholesaleService } from '../core/wholesale.service.ts';
import { OfferDetail } from './offer-detail.ts';

const offer: WholesaleOffer = {
  id: 'w1',
  supplierId: 's1',
  supplierName: 'Textiles Ana',
  kind: 'normal',
  name: 'Camisetas',
  description: 'Algodón de buena calidad',
  images: ['w1/foto.jpg'],
  notes: 'Se paga a 30 días',
  status: 'active',
  packageUnit: 'Paquete',
  unitsPerPackage: 10,
  baseUnit: 'Camiseta',
  priceTiers: [{ minQuantity: 50, priceUsd: 0.85 }],
  commissionTiers: [],
  commissionType: 'percent',
  commissionPercent: 10,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

test('muestra empaque, precios, comisión y notas', async () => {
  const wholesale = { get: vi.fn(async () => offer) };
  const catalog = { imageUrls: vi.fn(async () => []) };

  await render(OfferDetail, {
    inputs: { offerId: 'w1' },
    providers: [
      { provide: WholesaleService, useValue: wholesale },
      { provide: CatalogService, useValue: catalog },
    ],
  });

  expect(await screen.findByText('Camisetas')).toBeTruthy();
  expect(screen.getByText('Algodón de buena calidad')).toBeTruthy();
  expect(screen.getByText('Paquete')).toBeTruthy();
  expect(screen.getByText('10')).toBeTruthy();
  expect(screen.getByText('Camiseta')).toBeTruthy();
  expect(screen.getByText('0.85 USD - De 50 en adelante')).toBeTruthy();
  expect(screen.getByText('Comisión 10%')).toBeTruthy();
  expect(screen.getByText('Se paga a 30 días')).toBeTruthy();
});

test('muestra el precio del contenedor en importación', async () => {
  const wholesale = {
    get: vi.fn(async () => ({ ...offer, kind: 'import' as const, containerPriceUsd: 1200 })),
  };
  const catalog = { imageUrls: vi.fn(async () => []) };

  await render(OfferDetail, {
    inputs: { offerId: 'w1' },
    providers: [
      { provide: WholesaleService, useValue: wholesale },
      { provide: CatalogService, useValue: catalog },
    ],
  });

  expect(await screen.findByText('1200.00 USD - Contenedor')).toBeTruthy();
});

test('muestra el error de carga', async () => {
  const wholesale = { get: vi.fn(async () => Promise.reject(new Error('sin red'))) };
  const catalog = { imageUrls: vi.fn(async () => []) };

  await render(OfferDetail, {
    inputs: { offerId: 'w1' },
    providers: [
      { provide: WholesaleService, useValue: wholesale },
      { provide: CatalogService, useValue: catalog },
    ],
  });

  expect(await screen.findByText('No se pudo cargar la oferta')).toBeTruthy();
});
