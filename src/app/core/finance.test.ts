import {
  buildFinanceSummary,
  commissionMovements,
  currentMonthRange,
  dateInMonth,
  expenseMovements,
  inMonth,
  monthLabel,
  movementAmount,
  sortMovementsDesc,
} from './finance.ts';
import type { CommissionEntry } from './models/commission.model.ts';
import { describe, expect, it } from 'vitest';

const commission = (over: Partial<CommissionEntry> = {}): CommissionEntry => ({
  id: 'c1',
  amount: 10,
  currency: 'USD',
  status: 'settled',
  source: 'order',
  createdAt: '2026-12-02T10:00:00Z',
  settledAt: '2026-12-05T10:00:00Z',
  referenceId: 'order-1',
  ...over,
});

const expense = {
  id: 'e1',
  category: 'Envío',
  amount: 4,
  currency: 'USD' as const,
  expenseDate: '2026-12-04',
};

describe('rango del mes', () => {
  it('va del primer al último día', () => {
    const range = currentMonthRange(new Date(2026, 11, 15));
    expect(range.from.getDate()).toBe(1);
    expect(range.to.getDate()).toBe(31);
    expect(monthLabel(range.from)).toBe('diciembre de 2026');
  });

  it('incluye el último día y excluye el siguiente', () => {
    const range = currentMonthRange(new Date(2026, 11, 15));
    expect(inMonth(new Date(2026, 11, 31, 23, 59).toISOString(), range)).toBe(true);
    expect(inMonth(new Date(2027, 0, 1, 0, 1).toISOString(), range)).toBe(false);
    expect(dateInMonth('2026-12-31', range)).toBe(true);
    expect(dateInMonth('2027-01-01', range)).toBe(false);
  });
});

describe('buildFinanceSummary', () => {
  it('separa USD de CUP y resta gastos del neto', () => {
    const summary = buildFinanceSummary(
      [
        commission(),
        commission({ id: 'c2', status: 'pending', settledAt: undefined, amount: 7 }),
        commission({ id: 'c3', currency: 'CUP', amount: 1000 }),
      ],
      [expense, { ...expense, id: 'e2', currency: 'CUP', amount: 400 }],
    );

    expect(summary.USD).toEqual({ collected: 10, pending: 7, expenses: 4, net: 6 });
    expect(summary.CUP).toEqual({ collected: 1000, pending: 0, expenses: 400, net: 600 });
  });

  it('las pendientes no entran en el neto', () => {
    const summary = buildFinanceSummary([commission({ status: 'pending', amount: 50 })], []);
    expect(summary.USD.net).toBe(0);
    expect(summary.USD.pending).toBe(50);
  });
});

describe('movimientos', () => {
  it('usa settled_at para cobradas y created_at para pendientes', () => {
    const movements = commissionMovements([
      commission(),
      commission({ id: 'c2', status: 'pending', settledAt: undefined }),
    ]);

    expect(movements[0]).toMatchObject({ kind: 'collected', date: '2026-12-05T10:00:00Z' });
    expect(movements[1]).toMatchObject({ kind: 'pending', date: '2026-12-02T10:00:00Z' });
  });

  it('ordena del más reciente al más viejo', () => {
    const movements = sortMovementsDesc([
      ...commissionMovements([commission()]),
      ...expenseMovements([{ ...expense, expenseDate: '2026-12-20' }]),
    ]);
    expect(movements[0].id).toBe('expense-e1');
  });

  it('los gastos llevan signo negativo', () => {
    const [movement] = expenseMovements([expense]);
    expect(movementAmount(movement)).toBe('-USD 4.00');
    expect(movementAmount(commissionMovements([commission()])[0])).toBe('+USD 10.00');
  });
});
