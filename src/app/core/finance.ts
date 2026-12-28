/**
 * Cálculo del resumen financiero del mes. Función pura: recibe las comisiones
 * y los gastos ya filtrados por fecha.
 */
import { CURRENCIES, formatMoney, roundMoney, type Currency } from './currency.ts';
import type { CommissionEntry } from './models/commission.model.ts';

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Un gasto del negocio (tabla `expenses`, sin los borrados). */
export interface Expense {
  id: string;
  category: string;
  description?: string;
  amount: number;
  currency: Currency;
  /** 'YYYY-MM-DD' */
  expenseDate: string;
}

export interface CurrencyTotals {
  /** Comisiones cobradas en el mes. */
  collected: number;
  /** Comisiones pendientes creadas en el mes: informativas, no suman al neto. */
  pending: number;
  /** Gastos del mes. */
  expenses: number;
  /** Cobradas menos gastos. */
  net: number;
}

export type FinanceSummary = Record<Currency, CurrencyTotals>;

export type MovementKind = 'collected' | 'pending' | 'expense';

export const MOVEMENT_LABELS: Record<MovementKind, string> = {
  collected: 'Comisión cobrada',
  pending: 'Comisión pendiente',
  expense: 'Gasto',
};

/** Movimiento de la lista. `amount` siempre es positivo; el signo va en `kind`. */
export interface FinanceMovement {
  id: string;
  kind: MovementKind;
  date: string;
  label: string;
  detail?: string;
  amount: number;
  currency: Currency;
}

export interface MonthRange {
  from: Date;
  to: Date;
}

/** Del primer al último día del mes de `now`, a medianoche local. */
export function currentMonthRange(now: Date = new Date()): MonthRange {
  return {
    from: new Date(now.getFullYear(), now.getMonth(), 1),
    to: new Date(now.getFullYear(), now.getMonth() + 1, 0),
  };
}

/** Nombre del mes en minúsculas, con el año: «diciembre de 2026». */
export function monthLabel(date: Date): string {
  return `${MONTHS[date.getMonth()] ?? ''} de ${date.getFullYear()}`;
}

/** Los dos bordes del mes, ambos inclusive. */
export function inMonth(iso: string | undefined, range: MonthRange): boolean {
  if (!iso) return false;
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return false;
  return time >= range.from.getTime() && time <= range.to.getTime() + 86_399_999;
}

/** 'YYYY-MM-DD' del mismo mes que el rango. */
export function dateInMonth(value: string, range: MonthRange): boolean {
  if (!value) return false;
  const [year, month] = value.split('-').map(Number);
  return year === range.from.getFullYear() && month === range.from.getMonth() + 1;
}

/** Suma comisiones y gastos por moneda y calcula el neto. */
export function buildFinanceSummary(
  commissions: readonly CommissionEntry[],
  expenses: readonly Expense[],
): FinanceSummary {
  const summary = emptySummary();
  for (const entry of commissions) {
    const totals = summary[entry.currency];
    if (entry.status === 'settled') totals.collected += entry.amount;
    else totals.pending += entry.amount;
  }
  for (const expense of expenses) {
    summary[expense.currency].expenses += expense.amount;
  }
  for (const currency of CURRENCIES) {
    const totals = summary[currency];
    totals.collected = roundMoney(totals.collected);
    totals.pending = roundMoney(totals.pending);
    totals.expenses = roundMoney(totals.expenses);
    totals.net = roundMoney(totals.collected - totals.expenses);
  }
  return summary;
}

/** Comisiones del mes a movimientos, con la fecha del estado que las cuenta. */
export function commissionMovements(
  commissions: readonly CommissionEntry[],
): FinanceMovement[] {
  return commissions.map((entry) => {
    const collected = entry.status === 'settled';
    return {
      id: `${entry.status}-${entry.id}`,
      kind: collected ? 'collected' : 'pending',
      date: collected ? (entry.settledAt ?? entry.createdAt) : entry.createdAt,
      label: entry.productName ?? 'Comisión',
      detail: [entry.customerName, `#${entry.referenceId.slice(0, 8)}`]
        .filter((value) => !!value)
        .join(' · '),
      amount: entry.amount,
      currency: entry.currency,
    };
  });
}

/** Gastos del mes a movimientos. La fecha se ancla al mediodía local. */
export function expenseMovements(expenses: readonly Expense[]): FinanceMovement[] {
  return expenses.map((expense) => ({
    id: `expense-${expense.id}`,
    kind: 'expense',
    date: `${expense.expenseDate}T12:00:00.000Z`,
    label: expense.description ?? expense.category,
    detail: expense.description ? expense.category : undefined,
    amount: expense.amount,
    currency: expense.currency,
  }));
}

/** Movimientos del mes, del más reciente al más viejo. */
export function sortMovementsDesc(movements: readonly FinanceMovement[]): FinanceMovement[] {
  return [...movements].sort((a, b) => b.date.localeCompare(a.date));
}

/** «+USD 12.50» para entradas y «-USD 12.50» para gastos. */
export function movementAmount(movement: FinanceMovement): string {
  const value = formatMoney(movement.amount, movement.currency);
  return movement.kind === 'expense' ? `-${value}` : `+${value}`;
}

function emptySummary(): FinanceSummary {
  return {
    USD: { collected: 0, pending: 0, expenses: 0, net: 0 },
    CUP: { collected: 0, pending: 0, expenses: 0, net: 0 },
  };
}
