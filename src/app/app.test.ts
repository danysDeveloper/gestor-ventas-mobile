import { signal } from '@angular/core';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { App } from './app.ts';
import { AuthService } from './core/auth.service.ts';
import { CatalogService } from './core/catalog.service.ts';
import { CommissionsService } from './core/commissions.service.ts';
import { CustomersService } from './core/customers.service.ts';
import { DashboardService } from './core/dashboard.service.ts';
import { DirectoryService } from './core/directory.service.ts';
import { FinanceService } from './core/finance.service.ts';
import { FollowUpService } from './core/follow-up.service.ts';
import { SyncService } from './core/offline/sync.service.ts';
import { OrdersService } from './core/orders.service.ts';
import { ScammerService } from './core/scammer.service.ts';
import { WholesaleService } from './core/wholesale.service.ts';

function authStub(session: unknown = null) {
  return {
    ready: signal(true),
    session: signal(session),
    signIn: vi.fn(async () => null),
    signOut: vi.fn(async () => undefined),
  };
}

function syncStub(online = true) {
  return {
    online: signal(online),
    pending: signal(0),
    syncing: signal(false),
    start: vi.fn(async () => undefined),
    flush: vi.fn(async () => undefined),
    syncAll: vi.fn(async () => online),
  };
}

const summaryStub = {
  load: vi.fn(async () => ({
    monthLabel: 'junio',
    salesMonth: 120,
    ordersMonth: 2,
    commissionsMonth: 12,
    activeOffers: 1,
    pendingOrders: 1,
    scammerReportsMonth: 0,
    lowStock: [],
    recentOrders: [],
  })),
};

const emptyFinance = {
  summary: {
    USD: { collected: 0, pending: 0, expenses: 0, net: 0 },
    CUP: { collected: 0, pending: 0, expenses: 0, net: 0 },
  },
  movements: [],
};

function providers(session: unknown, online = true) {
  return [
    { provide: AuthService, useValue: authStub(session) },
    { provide: CatalogService, useValue: { cached: vi.fn(async () => []), list: vi.fn(async () => []), get: vi.fn(async () => null) } },
    { provide: OrdersService, useValue: { list: vi.fn(async () => []), get: vi.fn(async () => null) } },
    { provide: WholesaleService, useValue: { list: vi.fn(async () => []), get: vi.fn(async () => null) } },
    { provide: ScammerService, useValue: { list: vi.fn(async () => []), get: vi.fn(async () => null) } },
    { provide: CustomersService, useValue: { cached: vi.fn(async () => []), list: vi.fn(async () => []) } },
    { provide: DirectoryService, useValue: { list: vi.fn(async () => []) } },
    { provide: CommissionsService, useValue: { list: vi.fn(async () => []) } },
    { provide: FinanceService, useValue: { load: vi.fn(async () => emptyFinance) } },
    { provide: FollowUpService, useValue: { cached: vi.fn(async () => []), list: vi.fn(async () => []) } },
    { provide: DashboardService, useValue: summaryStub },
    { provide: SyncService, useValue: syncStub(online) },
  ];
}

test('sin sesión muestra la pantalla de acceso', async () => {
  await render(App, { providers: [{ provide: AuthService, useValue: authStub() }] });

  expect(screen.getByText('Gestor de Ventas')).toBeTruthy();
  expect(screen.getByText('Entrar')).toBeTruthy();
});

test('con sesión abre en Inicio y recorre las pestañas', async () => {
  await render(App, { providers: providers({ user: { email: 'ana@example.com' } }) });

  expect(await screen.findByText('Ventas del mes')).toBeTruthy();
  const user = userEvent.setup();

  await user.press(screen.getByTestId('tab-orders'));
  expect(await screen.findByText('No hay pedidos')).toBeTruthy();

  await user.press(screen.getByTestId('tab-products'));
  expect(await screen.findByText('No hay productos')).toBeTruthy();

  await user.press(screen.getByTestId('tab-offers'));
  expect(await screen.findByText('No hay ofertas mayoristas')).toBeTruthy();
});

test('Más lleva a Estafadores y a las listas de directorio', async () => {
  const providersList = providers({ user: { email: 'ana@example.com' } });
  await render(App, { providers: providersList });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('tab-more'));

  await screen.findByTestId('more-scammers');
  await user.press(screen.getByTestId('more-scammers'));
  expect(await screen.findByText('No hay reportes')).toBeTruthy();
});

test('Más abre Comisiones y vuelve con la flecha', async () => {
  await render(App, { providers: providers({ user: { email: 'ana@example.com' } }) });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('tab-more'));
  await screen.findByTestId('more-commissions');
  await user.press(screen.getByTestId('more-commissions'));

  expect(await screen.findByText('No hay comisiones')).toBeTruthy();

  await user.press(screen.getByTestId('more-back'));
  expect(await screen.findByTestId('more-finance')).toBeTruthy();
});

test('Más abre Seguimiento', async () => {
  await render(App, { providers: providers({ user: { email: 'ana@example.com' } }) });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('tab-more'));
  await screen.findByTestId('more-follow-ups');
  await user.press(screen.getByTestId('more-follow-ups'));

  expect(await screen.findByText('No hay seguimientos')).toBeTruthy();
});

test('sin red muestra el aviso en la cabecera', async () => {
  await render(App, {
    providers: providers({ user: { email: 'ana@example.com' } }, false),
  });

  expect(screen.getByText('Sin conexión · ves la copia del teléfono')).toBeTruthy();
});
