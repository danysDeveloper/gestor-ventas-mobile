import { Component, inject, output, signal } from '@angular/core';
import { ScrollView, Text, View } from '@ng-native/components';
import { type Currency } from '../core/currency.ts';
import { FinanceService } from '../core/finance.service.ts';
import { parseNumber, todayIso } from '../core/forms.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { ChoiceField, type ChoiceOption } from '../ui/choice-field.ts';
import { FormActions } from '../ui/form-actions.ts';
import { FormField } from '../ui/form-field.ts';

const CURRENCY_OPTIONS: readonly ChoiceOption[] = [
  { key: 'USD', label: 'USD' },
  { key: 'CUP', label: 'CUP' },
];

/** Alta de gasto: categoría, monto, moneda, descripción y fecha. */
@Component({
  selector: 'app-expense-form',
  imports: [ChoiceField, FormActions, FormField, ScrollView, Text, View],
  template: `
    <scroll-view class="body">
      <view class="inner">
        <text class="title">Nuevo gasto</text>

        <app-form-field
          label="Categoría"
          [required]="true"
          testID="expense-category"
          placeholder="Transporte, alquiler…"
          [value]="category()"
          (changed)="category.set($event)"
        />
        <view class="pair">
          <view class="half">
            <app-form-field
              label="Monto"
              [required]="true"
              keyboardType="decimal-pad"
              testID="expense-amount"
              placeholder="0.00"
              [value]="amount()"
              (changed)="amount.set($event)"
            />
          </view>
          <view class="half">
            <app-choice-field
              label="Moneda"
              testID="expense-currency"
              [options]="currencies"
              [selected]="currency()"
              (select)="pickCurrency($event)"
            />
          </view>
        </view>
        <app-form-field
          label="Descripción"
          testID="expense-description"
          placeholder="Opcional"
          [value]="description()"
          (changed)="description.set($event)"
        />
        <app-form-field
          label="Fecha"
          [required]="true"
          testID="expense-date"
          hint="Formato aaaa-mm-dd"
          [value]="expenseDate()"
          (changed)="expenseDate.set($event)"
        />

        <app-form-actions
          testID="expense-form"
          [busy]="busy()"
          [error]="error()"
          (cancel)="cancel.emit()"
          (submit)="save()"
        />
      </view>
    </scroll-view>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .body {
      flex: 1;
    }
    .inner {
      gap: 12px;
      padding: 4px 16px 28px;
    }
    .title {
      color: #26201c;
      font-size: 20px;
      font-weight: 700;
    }
    .pair {
      flex-direction: row;
      gap: 10px;
    }
    .half {
      flex: 1;
    }
  `,
})
export class ExpenseForm {
  private readonly finance = inject(FinanceService);
  private readonly sync = inject(SyncService);

  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly currencies = CURRENCY_OPTIONS;
  protected readonly category = signal('');
  protected readonly amount = signal('');
  protected readonly currency = signal<Currency>('USD');
  protected readonly description = signal('');
  protected readonly expenseDate = signal(todayIso());
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected pickCurrency(key: string): void {
    this.currency.set(key === 'CUP' ? 'CUP' : 'USD');
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.error.set(null);

    const category = this.category().trim();
    if (!category) {
      this.error.set('La categoría es obligatoria');
      return;
    }
    const amount = parseNumber(this.amount());
    if (amount === undefined || amount <= 0) {
      this.error.set('El monto debe ser mayor que cero');
      return;
    }
    const expenseDate = this.expenseDate().trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) {
      this.error.set('La fecha debe ser aaaa-mm-dd');
      return;
    }
    if (!this.sync.online()) {
      this.error.set('Necesitas conexión para crear');
      return;
    }

    this.busy.set(true);
    try {
      await this.finance.createExpense({
        category,
        amount,
        currency: this.currency(),
        description: this.description().trim() || undefined,
        expenseDate,
      });
      this.saved.emit();
    } catch {
      this.error.set('No se pudo crear el gasto. Revisa los datos y la conexión.');
    } finally {
      this.busy.set(false);
    }
  }
}
