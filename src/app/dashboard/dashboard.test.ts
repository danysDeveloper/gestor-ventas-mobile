import { render, screen } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { DashboardService } from '../core/dashboard.service.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { Dashboard } from './dashboard.ts';

const summary = {
  monthLabel: 'junio',
  salesMonth: 120,
  ordersMonth: 2,
  commissionsMonth: 12,
  activeOffers: 1,
  pendingOrders: 1,
  scammerReportsMonth: 0,
  lowStock: [
    {
      id: 'p1',
      sku: 'SKU-1',
      name: 'Gorra',
      images: [],
      price: 8,
      commissionType: 'percent' as const,
      commissionValue: 5,
      status: 'published' as const,
      stock: 2,
      channelIds: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ],
  recentOrders: [
    {
      id: 'o1',
      customerName: 'Ana',
      status: 'pending' as const,
      subtotal: 20,
      commissionTotal: 2,
      total: 20,
      createdAt: '2026-06-02T10:00:00Z',
      updatedAt: '2026-06-02T10:00:00Z',
    },
  ],
};

test('muestra los números del mes, el stock bajo y el último pedido', async () => {
  await render(Dashboard, {
    providers: [
      { provide: DashboardService, useValue: { load: vi.fn(async () => summary) } },
      {
        provide: SyncService,
        useValue: { online: () => true, pending: () => 0, syncing: () => false },
      },
    ],
  });

  expect(await screen.findByText('Ventas del mes')).toBeTruthy();
  expect(screen.getByText('$120.00')).toBeTruthy();
  expect(screen.getByText('Resumen de junio')).toBeTruthy();
  expect(screen.getByText('Gorra')).toBeTruthy();
  expect(screen.getByText('Ana')).toBeTruthy();
  expect(screen.getAllByText('Pedidos pendientes').length).toBeGreaterThan(0);
});

test('informa cuando falla la carga', async () => {
  await render(Dashboard, {
    providers: [
      {
        provide: DashboardService,
        useValue: { load: vi.fn(async () => Promise.reject(new Error('sin red'))) },
      },
      {
        provide: SyncService,
        useValue: { online: () => false, pending: () => 0, syncing: () => false },
      },
    ],
  });

  expect((await screen.findAllByText('No se pudo cargar el resumen')).length).toBeGreaterThan(0);
});
