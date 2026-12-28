import { inject, Injectable } from '@angular/core';
import {
  buildFinanceSummary,
  commissionMovements,
  dateInMonth,
  expenseMovements,
  inMonth,
  sortMovementsDesc,
  type Expense,
  type FinanceMovement,
  type FinanceSummary,
  type MonthRange,
} from './finance.ts';
import type { CommissionEntry } from './models/commission.model.ts';
import { CommissionsService } from './commissions.service.ts';
import { normalizeCurrency, type Currency } from './currency.ts';
import { supabase } from './supabase.client.ts';

export interface ExpenseInput {
  category: string;
  amount: number;
  currency: Currency;
  description?: string;
  /** 'YYYY-MM-DD' */
  expenseDate: string;
}

export interface FinanceView {
  summary: FinanceSummary;
  movements: FinanceMovement[];
}

/** Movimientos del mes: comisiones cobradas y pendientes, y gastos. */
@Injectable({ providedIn: 'root' })
export class FinanceService {
  private readonly commissions = inject(CommissionsService);

  async load(range: MonthRange): Promise<FinanceView> {
    const [all, expenses] = await Promise.all([this.commissions.list(), this.expenses(range)]);

    const collected = all.filter(
      (entry) => entry.status === 'settled' && inMonth(entry.settledAt, range),
    );
    const pending = all.filter(
      (entry) => entry.status === 'pending' && inMonth(entry.createdAt, range),
    );
    const commissionEntries: CommissionEntry[] = [...collected, ...pending];

    return {
      summary: buildFinanceSummary(commissionEntries, expenses),
      movements: sortMovementsDesc([
        ...commissionMovements(commissionEntries),
        ...expenseMovements(expenses),
      ]),
    };
  }

  /** Crea un gasto en Supabase. Necesita red; la lista del mes lo leerá. */
  async createExpense(input: ExpenseInput): Promise<Expense> {
    const { data, error } = await supabase
      .from('expenses')
      .insert({
        category: input.category.trim(),
        amount: input.amount,
        currency: input.currency,
        description: input.description?.trim() || null,
        expense_date: input.expenseDate,
      })
      .select('*')
      .single();
    if (error) throw error;

    const row = data as Record<string, unknown>;
    return {
      id: String(row['id']),
      category: String(row['category'] ?? input.category),
      description: input.description?.trim() || undefined,
      amount: Number(row['amount']),
      currency: normalizeCurrency(row['currency']),
      expenseDate: String(row['expense_date'] ?? input.expenseDate),
    };
  }

  /** Gastos activos (sin borrar) con `expense_date` en el mes. */
  private async expenses(range: MonthRange): Promise<Expense[]> {
    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .is('deleted_at', null)
      .order('expense_date', { ascending: false });
    if (error) throw error;

    return ((data ?? []) as Record<string, unknown>[])
      .map((row) => {
        const description =
          typeof row['description'] === 'string' && row['description'].trim()
            ? row['description'].trim()
            : undefined;
        return {
          id: String(row['id']),
          category: String(row['category'] ?? 'Otro'),
          description,
          amount: Number(row['amount']),
          currency: normalizeCurrency(row['currency']),
          expenseDate: String(row['expense_date'] ?? ''),
        } satisfies Expense;
      })
      .filter((expense) => dateInMonth(expense.expenseDate, range));
  }
}
