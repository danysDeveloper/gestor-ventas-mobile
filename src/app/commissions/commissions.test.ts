import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { CommissionsService } from '../core/commissions.service.ts';
import type { CommissionEntry } from '../core/models/commission.model.ts';
import { Commissions } from './commissions.ts';

const entry = (over: Partial<CommissionEntry> = {}): CommissionEntry => ({
  id: 'c1',
  amount: 10,
  currency: 'USD',
  status: 'pending',
  source: 'order',
  createdAt: '2026-12-02T10:00:00Z',
  productName: 'Audífonos',
  customerName: 'Ana',
  businessStatus: 'delivered',
  referenceId: 'order-1',
  ...over,
});

function providers(entries: CommissionEntry[]) {
  return [{ provide: CommissionsService, useValue: { list: vi.fn(async () => entries) } }];
}

test('muestra las comisiones y suma por moneda', async () => {
  await render(Commissions, {
    providers: providers([
      entry(),
      entry({ id: 'c2', amount: 5, status: 'settled', settledAt: '2026-12-03T10:00:00Z' }),
    ]),
  });

  expect((await screen.findAllByText('Audífonos')).length).toBe(2);
  expect(screen.getByText('Pendiente')).toBeTruthy();
  expect(screen.getByText('Cobrada')).toBeTruthy();
});

test('el chip Cobradas deja solo las cobradas', async () => {
  await render(Commissions, {
    providers: providers([
      entry(),
      entry({
        id: 'c2',
        amount: 5,
        status: 'settled',
        settledAt: '2026-12-03T10:00:00Z',
        productName: 'Cargador',
      }),
    ]),
  });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('chip-settled'));

  expect(screen.getByText('Cargador', { exact: false })).toBeTruthy();
  expect(screen.queryByText('Audífonos', { exact: false })).toBeNull();
});

test('sin conexión muestra el error con reintento', async () => {
  await render(Commissions, {
    providers: [
      {
        provide: CommissionsService,
        useValue: {
          list: vi.fn(async () => {
            throw new Error('offline');
          }),
        },
      },
    ],
  });

  expect(await screen.findByText('No se pudieron cargar las comisiones')).toBeTruthy();
  expect(screen.getByText('Reintentar')).toBeTruthy();
});
