import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Pressable, ScrollView, Text, View } from '@ng-native/components';
import { CURRENCIES, formatMoney, type Currency } from '../core/currency.ts';
import { currentMonthRange, monthLabel, movementAmount, MOVEMENT_LABELS } from '../core/finance.ts';
import type { FinanceView } from '../core/finance.service.ts';
import { FinanceService } from '../core/finance.service.ts';
import { shortDate } from '../core/models/order.model.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { FilterChips } from '../ui/filter-chips.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { ExpenseForm } from './expense-form.ts';

type Filter = 'all' | 'in' | 'out';

const FILTERS: readonly { key: Filter; label: string }[] = [
  { key: 'all', label: 'Todo' },
  { key: 'in', label: 'Entradas' },
  { key: 'out', label: 'Gastos' },
];

/** Finanzas del mes de solo lectura: cobrado, gastos, neto y movimientos. */
@Component({
  selector: 'app-finance',
  imports: [
    EmptyState,
    ExpenseForm,
    FilterChips,
    LoadingState,
    Pressable,
    ScrollView,
    Text,
    View,
  ],
  template: `
    @if (creating()) {
      <app-expense-form (saved)="closeForm()" (cancel)="closeForm()" />
    } @else {
    <view class="head">
      <pressable
        class="add"
        accessibilityRole="button"
        testID="new-expense"
        (press)="creating.set(true)"
      >
        <text class="add-label">+ Gasto</text>
      </pressable>
    </view>
    <app-filter-chips [options]="filters" [selected]="filter()" (select)="pick($event)" />

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <app-empty-state
        glyph="!"
        title="No se pudieron cargar las finanzas"
        [hint]="error() ?? ''"
        actionLabel="Reintentar"
        (action)="load()"
      />
    } @else if (view(); as data) {
      <scroll-view class="scroll">
        <view class="body">
          <text class="kicker">{{ month() }}</text>

          @for (currency of currencies; track currency) {
            <view class="card">
              <view class="card-head">
                <text class="card-currency">{{ currency }}</text>
                <text class="card-net-label">Neto del mes</text>
              </view>
              <text class="card-net">{{ money(data.summary[currency].net, currency) }}</text>
              <view class="pair">
                <view class="pair-item">
                  <text class="pair-label">Cobrado</text>
                  <text class="pair-value">{{ money(data.summary[currency].collected, currency) }}</text>
                </view>
                <view class="pair-item">
                  <text class="pair-label">Gastos</text>
                  <text class="pair-value">{{ money(data.summary[currency].expenses, currency) }}</text>
                </view>
                <view class="pair-item">
                  <text class="pair-label">Pendiente</text>
                  <text class="pair-value muted">{{ money(data.summary[currency].pending, currency) }}</text>
                </view>
              </view>
            </view>
          }

          <text class="section">Movimientos</text>
          @if (movements().length === 0) {
            <app-empty-state
              glyph="◎"
              title="Sin movimientos este mes"
              hint="Aparecen las comisiones y los gastos del mes"
            />
          } @else {
            <view class="list">
              @for (movement of movements(); track movement.id) {
                <view class="row">
                  <view class="dot" [class.out]="movement.kind === 'expense'" />
                  <view class="row-text">
                    <text class="row-title">{{ movement.label }}</text>
                    <text class="row-meta">{{ detail(movement) }}</text>
                  </view>
                  <text class="amount" [class.out]="movement.kind === 'expense'">
                    {{ amount(movement) }}
                  </text>
                </view>
              }
            </view>
          }
          <text class="note">Los gastos nuevos se guardan con el botón + Gasto.</text>
        </view>
      </scroll-view>
    }
    }
  `,
  styles: `
    :host {
      flex: 1;
    }
    .head {
      align-items: flex-end;
      padding: 0 16px 8px;
    }
    .add {
      padding: 10px 14px;
      border-radius: 12px;
      background-color: #9d3b2d;
    }
    .add-label {
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
    }
    .scroll {
      flex: 1;
    }
    .body {
      gap: 10px;
      padding: 4px 16px 28px;
    }
    .kicker {
      color: #9d3b2d;
      font-size: 12px;
      font-weight: 700;
      text-transform: capitalize;
    }
    .card {
      gap: 4px;
      padding: 14px;
      border-radius: 16px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .card-head {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
    .card-currency {
      color: #9d3b2d;
      font-size: 11px;
      font-weight: 700;
    }
    .card-net-label {
      color: #6b615c;
      font-size: 11px;
      font-weight: 600;
    }
    .card-net {
      color: #26201c;
      font-size: 24px;
      font-weight: 700;
    }
    .pair {
      flex-direction: row;
      gap: 8px;
      margin-top: 4px;
    }
    .pair-item {
      flex: 1;
      gap: 1px;
    }
    .pair-label {
      color: #6b615c;
      font-size: 11px;
    }
    .pair-value {
      color: #26201c;
      font-size: 13px;
      font-weight: 700;
    }
    .pair-value.muted {
      color: #a8681c;
    }
    .section {
      margin-top: 8px;
      color: #26201c;
      font-size: 15px;
      font-weight: 700;
    }
    .list {
      gap: 8px;
    }
    .row {
      flex-direction: row;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 4px;
      background-color: #2f6f4f;
    }
    .dot.out {
      background-color: #b3352b;
    }
    .row-text {
      flex: 1;
      gap: 2px;
    }
    .row-title {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .row-meta {
      color: #6b615c;
      font-size: 12px;
    }
    .amount {
      color: #2f6f4f;
      font-size: 14px;
      font-weight: 700;
    }
    .amount.out {
      color: #b3352b;
    }
    .note {
      margin-top: 6px;
      color: #b7a99d;
      font-size: 12px;
      text-align: center;
    }
  `,
})
export class Finance implements OnInit {
  private readonly service = inject(FinanceService);
  private readonly range = currentMonthRange();

  protected readonly filters = FILTERS;
  protected readonly currencies = CURRENCIES;
  protected readonly month = (): string => monthLabel(this.range.from);

  protected readonly view = signal<FinanceView | null>(null);
  protected readonly creating = signal(false);
  protected readonly filter = signal<Filter>('all');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly movements = computed(() => {
    const data = this.view();
    if (!data) return [];
    const key = this.filter();
    if (key === 'all') return data.movements;
    return data.movements.filter((movement) =>
      key === 'out' ? movement.kind === 'expense' : movement.kind !== 'expense',
    );
  });

  ngOnInit(): void {
    void this.load();
  }

  /** Cierra el formulario y recarga las finanzas con el gasto nuevo. */
  protected closeForm(): void {
    this.creating.set(false);
    void this.load();
  }

  protected pick(key: string): void {
    this.filter.set(key as Filter);
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.view.set(await this.service.load(this.range));
    } catch {
      this.error.set('Necesitas conexión para ver las finanzas');
    } finally {
      this.loading.set(false);
    }
  }

  protected money(value: number, currency: Currency): string {
    return formatMoney(value, currency);
  }

  protected amount(movement: FinanceView['movements'][number]): string {
    return movementAmount(movement);
  }

  protected detail(movement: FinanceView['movements'][number]): string {
    return [MOVEMENT_LABELS[movement.kind], movement.detail, shortDate(movement.date)]
      .filter((value) => !!value)
      .join(' · ');
  }
}
