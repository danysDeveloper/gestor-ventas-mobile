import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ScrollView, Text, View } from '@ng-native/components';
import { CommissionsService } from '../core/commissions.service.ts';
import { CURRENCIES, formatMoney, type Currency } from '../core/currency.ts';
import { shortDate } from '../core/models/order.model.ts';
import {
  COMMISSION_SOURCE_LABELS,
  COMMISSION_STATUS_LABELS,
  summarizeCommissions,
  type CommissionEntry,
  type CommissionSummary,
} from '../core/models/commission.model.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { FilterChips } from '../ui/filter-chips.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { StatusPill, type PillTone } from '../ui/status-pill.ts';

type Filter = 'all' | 'pending' | 'settled';

const FILTERS: readonly { key: Filter; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'pending', label: 'Pendientes' },
  { key: 'settled', label: 'Cobradas' },
];

/** Comisiones de solo lectura, con filtro por estado. Necesita red. */
@Component({
  selector: 'app-commissions',
  imports: [
    EmptyState,
    FilterChips,
    LoadingState,
    ScrollView,
    StatusPill,
    Text,
    View,
  ],
  template: `
    <app-filter-chips [options]="filters" [selected]="filter()" (select)="pick($event)" />

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <app-empty-state
        glyph="!"
        title="No se pudieron cargar las comisiones"
        [hint]="error() ?? ''"
        actionLabel="Reintentar"
        (action)="load()"
      />
    } @else {
      <scroll-view class="scroll">
        <view class="body">
          <view class="totals">
            <text class="totals-title">Por cobrar y cobrado</text>
            @for (currency of currencies; track currency) {
              <view class="total-row">
                <text class="total-currency">{{ currency }}</text>
                <text class="total-value">{{ money(data()[currency].pending, currency) }}</text>
                <text class="total-sep">·</text>
                <text class="total-value muted">{{ money(data()[currency].settled, currency) }}</text>
              </view>
            }
            <text class="totals-hint">Izquierda: pendiente. Derecha: cobrado.</text>
          </view>

          <text class="section">{{ filtered().length }} comisiones</text>
          @if (filtered().length === 0) {
            <app-empty-state
              glyph="◎"
              [title]="filter() === 'all' ? 'No hay comisiones' : 'Ninguna en este estado'"
              hint="Las comisiones se crean con las ventas"
            />
          } @else {
            <view class="card">
              @for (entry of filtered(); track entry.id) {
                <view class="line">
                  <view class="badge">
                    <text class="badge-text">{{ sourceLetter(entry) }}</text>
                  </view>
                  <view class="line-text">
                    <text class="line-title">{{ entry.productName ?? 'Comisión' }}</text>
                    <text class="line-meta">{{ detail(entry) }}</text>
                  </view>
                  <view class="right">
                    <text class="price">{{ money(entry.amount, entry.currency) }}</text>
                    <app-status-pill
                      [label]="statusLabel(entry)"
                      [tone]="entry.status === 'settled' ? 'success' : 'warning'"
                    />
                  </view>
                </view>
              }
            </view>
          }
          <text class="note">Solo lectura: la liquidación se hace en el sistema web.</text>
        </view>
      </scroll-view>
    }
  `,
  styles: `
    :host {
      flex: 1;
    }
    .scroll {
      flex: 1;
    }
    .body {
      gap: 10px;
      padding: 4px 16px 28px;
    }
    .totals {
      gap: 4px;
      padding: 14px;
      border-radius: 16px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .totals-title {
      color: #6b615c;
      font-size: 11px;
      font-weight: 700;
    }
    .total-row {
      flex-direction: row;
      align-items: baseline;
      gap: 6px;
    }
    .total-currency {
      color: #9d3b2d;
      font-size: 11px;
      font-weight: 700;
      width: 32px;
    }
    .total-value {
      color: #26201c;
      font-size: 17px;
      font-weight: 700;
    }
    .total-value.muted {
      color: #6b615c;
      font-size: 14px;
      font-weight: 600;
    }
    .total-sep {
      color: #b7a99d;
      font-size: 14px;
    }
    .totals-hint {
      margin-top: 2px;
      color: #b7a99d;
      font-size: 11px;
    }
    .section {
      margin-top: 8px;
      color: #26201c;
      font-size: 15px;
      font-weight: 700;
    }
    .card {
      gap: 2px;
      padding: 2px 14px;
      border-radius: 16px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .line {
      flex-direction: row;
      align-items: center;
      gap: 12px;
      padding: 12px 0;
      border-bottom-width: 1px;
      border-bottom-color: #efe7e0;
    }
    .badge {
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      border-radius: 11px;
      background-color: #f6e7e2;
    }
    .badge-text {
      color: #9d3b2d;
      font-size: 13px;
      font-weight: 700;
    }
    .line-text {
      flex: 1;
      gap: 2px;
    }
    .line-title {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .line-meta {
      color: #6b615c;
      font-size: 12px;
    }
    .right {
      align-items: flex-end;
      gap: 3px;
    }
    .price {
      color: #26201c;
      font-size: 14px;
      font-weight: 700;
    }
    .note {
      margin-top: 6px;
      color: #b7a99d;
      font-size: 12px;
      text-align: center;
    }
  `,
})
export class Commissions implements OnInit {
  private readonly service = inject(CommissionsService);

  protected readonly filters = FILTERS;
  protected readonly currencies = CURRENCIES;

  protected readonly entries = signal<CommissionEntry[]>([]);
  protected readonly filter = signal<Filter>('all');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const key = this.filter();
    return key === 'all' ? this.entries() : this.entries().filter((e) => e.status === key);
  });

  protected readonly data = computed<CommissionSummary>(() =>
    summarizeCommissions(this.filtered()),
  );

  ngOnInit(): void {
    void this.load();
  }

  protected pick(key: string): void {
    this.filter.set(key as Filter);
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.entries.set(await this.service.list());
    } catch {
      this.error.set('Necesitas conexión para ver las comisiones');
    } finally {
      this.loading.set(false);
    }
  }

  protected money(value: number, currency: Currency): string {
    return formatMoney(value, currency);
  }

  protected statusLabel(entry: CommissionEntry): string {
    return COMMISSION_STATUS_LABELS[entry.status];
  }

  protected sourceLetter(entry: CommissionEntry): string {
    return COMMISSION_SOURCE_LABELS[entry.source].charAt(0);
  }

  protected detail(entry: CommissionEntry): string {
    return [entry.customerName, COMMISSION_SOURCE_LABELS[entry.source], shortDate(entry.createdAt)]
      .filter((value) => !!value)
      .join(' · ');
  }
}
