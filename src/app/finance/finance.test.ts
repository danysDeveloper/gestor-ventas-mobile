import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import type { FinanceView } from '../core/finance.service.ts';
import { FinanceService } from '../core/finance.service.ts';
import { Finance } from './finance.ts';

const view: FinanceView = {
  summary: {
    USD: { collected: 100, pending: 20, expenses: 40, net: 60 },
    CUP: { collected: 1000, pending: 0, expenses: 0, net: 1000 },
  },
  movements: [
    {
      id: 'collected-c1',
      kind: 'collected',
      date: '2026-12-05T10:00:00Z',
      label: 'Audífonos',
      detail: 'Ana',
      amount: 100,
      currency: 'USD',
    },
    {
      id: 'expense-e1',
      kind: 'expense',
      date: '2026-12-04T12:00:00Z',
      label: 'Envío',
      amount: 40,
      currency: 'USD',
    },
  ],
};

function providers() {
  return [{ provide: FinanceService, useValue: { load: vi.fn(async () => view) } }];
}

test('muestra el neto y los movimientos del mes', async () => {
  await render(Finance, { providers: providers() });

  expect(await screen.findByText('USD 60.00')).toBeTruthy();
  expect(screen.getAllByText('CUP 1,000.00').length).toBe(2);
  expect(screen.getByText('Audífonos')).toBeTruthy();
  expect(screen.getByText('-USD 40.00')).toBeTruthy();
});

test('el chip Gastos deja solo los gastos', async () => {
  await render(Finance, { providers: providers() });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('chip-out'));

  expect(screen.getByText('Envío')).toBeTruthy();
  expect(screen.queryByText('Audífonos')).toBeNull();
});

test('sin conexión muestra el error', async () => {
  await render(Finance, {
    providers: [
      {
        provide: FinanceService,
        useValue: {
          load: vi.fn(async () => {
            throw new Error('offline');
          }),
        },
      },
    ],
  });

  expect(await screen.findByText('No se pudieron cargar las finanzas')).toBeTruthy();
});
