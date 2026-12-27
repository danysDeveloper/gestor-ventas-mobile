import { signal } from '@angular/core';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { App } from './app.ts';
import { AuthService } from './core/auth.service.ts';
import { CatalogService } from './core/catalog.service.ts';
import { SyncService } from './core/offline/sync.service.ts';
import { OrdersService } from './core/orders.service.ts';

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
    start: vi.fn(async () => undefined),
    flush: vi.fn(async () => undefined),
    syncAll: vi.fn(async () => online),
  };
}

const catalogStub = { list: vi.fn(async () => []), get: vi.fn(async () => null) };
const ordersStub = { list: vi.fn(async () => []), get: vi.fn(async () => null) };

test('sin sesión muestra la pantalla de acceso', async () => {
  await render(App, { providers: [{ provide: AuthService, useValue: authStub() }] });

  expect(screen.getByText('Gestor de Ventas')).toBeTruthy();
  expect(screen.getByText('Entrar')).toBeTruthy();
});

test('con sesión muestra productos y cambia a pedidos', async () => {
  await render(App, {
    providers: [
      { provide: AuthService, useValue: authStub({ user: { email: 'ana@example.com' } }) },
      { provide: CatalogService, useValue: catalogStub },
      { provide: OrdersService, useValue: ordersStub },
      { provide: SyncService, useValue: syncStub() },
    ],
  });

  expect(await screen.findByText('No hay productos')).toBeTruthy();
  await userEvent.setup().press(screen.getByTestId('tab-orders'));

  expect(await screen.findByText('No hay pedidos')).toBeTruthy();
});

test('sin red muestra el aviso en la cabecera', async () => {
  await render(App, {
    providers: [
      { provide: AuthService, useValue: authStub({ user: { email: 'ana@example.com' } }) },
      { provide: CatalogService, useValue: catalogStub },
      { provide: OrdersService, useValue: ordersStub },
      { provide: SyncService, useValue: syncStub(false) },
    ],
  });

  expect(screen.getByText('Sin conexión')).toBeTruthy();
});
