import { Component, OnInit, inject, output, signal } from '@angular/core';
import { Pressable, ScrollView, Text, View } from '@ng-native/components';
import { DashboardService } from '../core/dashboard.service.ts';
import type { DashboardSummary } from '../core/dashboard.ts';
import { STATUS_LABELS, money as moneyValue } from '../core/models/product.model.ts';
import { ORDER_STATUS_LABELS } from '../core/order-state.ts';
import { shortDate } from '../core/models/order.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { StatCard } from '../ui/stat-card.ts';
import { StatusPill } from '../ui/status-pill.ts';

/** Inicio: números del mes, avisos y los últimos pedidos. */
@Component({
  selector: 'app-dashboard',
  imports: [
    EmptyState,
    LoadingState,
    Pressable,
    ScrollView,
    StatCard,
    StatusPill,
    Text,
    View,
  ],
  template: `
    <scroll-view class="scroll">
      <view class="body">
        <view class="hero">
          <text class="kicker">Resumen de {{ summary()?.monthLabel ?? 'este mes' }}</text>
        </view>

        @if (loading()) {
          <app-loading-state />
        } @else if (error()) {
          <app-empty-state
            glyph="!"
            title="No se pudo cargar el resumen"
            [hint]="error() ?? ''"
            actionLabel="Reintentar"
            (action)="load()"
          />
        } @else if (summary(); as data) {
          <view class="grid">
            <view class="grid-row">
              <app-stat-card
                label="Ventas del mes"
                [value]="money(data.salesMonth)"
                [hint]="data.ordersMonth + ' pedidos'"
                (selected)="goOrders.emit()"
              />
              <app-stat-card
                label="Comisiones"
                [value]="money(data.commissionsMonth)"
                hint="De los pedidos del mes"
                (selected)="goOrders.emit()"
              />
            </view>
            <view class="grid-row">
              <app-stat-card
                label="Por atender"
                [value]="count(data.pendingOrders)"
                hint="Pedidos pendientes"
                (selected)="goOrders.emit()"
              />
              <app-stat-card
                label="Mayoristas"
                [value]="count(data.activeOffers)"
                hint="Ofertas activas"
                (selected)="goOffers.emit()"
              />
            </view>
          </view>

          <text class="section">Requiere atención</text>
          <view class="card">
            <pressable class="line" accessibilityRole="button" (press)="goOrders.emit()">
              <view class="dot warn" />
              <view class="line-text">
                <text class="line-title">Pedidos pendientes</text>
                <text class="line-meta">{{ data.pendingOrders }} esperan respuesta</text>
              </view>
              <text class="chevron">›</text>
            </pressable>
            <pressable class="line" accessibilityRole="button" (press)="goProducts.emit()">
              <view class="dot danger" />
              <view class="line-text">
                <text class="line-title">Stock bajo</text>
                <text class="line-meta">
                  {{ data.lowStock.length }} productos con 5 o menos unidades
                </text>
              </view>
              <text class="chevron">›</text>
            </pressable>
            @if (sync.pending() > 0) {
              <view class="line">
                <view class="dot" />
                <view class="line-text">
                  <text class="line-title">Cambios sin enviar</text>
                  <text class="line-meta">{{ sync.pending() }} esperan conexión</text>
                </view>
              </view>
            }
            <pressable class="line" accessibilityRole="button" (press)="goScammers.emit()">
              <view class="dot" />
              <view class="line-text">
                <text class="line-title">Reportes de estafa</text>
                <text class="line-meta">{{ data.scammerReportsMonth }} este mes</text>
              </view>
              <text class="chevron">›</text>
            </pressable>
          </view>

          @if (data.lowStock.length > 0) {
            <text class="section">Productos por reponer</text>
            <view class="card">
              @for (product of data.lowStock; track product.id) {
                <pressable class="line" accessibilityRole="button" (press)="goProducts.emit()">
                  <view class="dot danger" />
                  <view class="line-text">
                    <text class="line-title">{{ product.name }}</text>
                    <text class="line-meta">
                      {{ statusLabel(product.status) }} · {{ product.stock }} unidades
                    </text>
                  </view>
                  <text class="price">{{ money(product.price) }}</text>
                </pressable>
              }
            </view>
          }

          <text class="section">Últimos pedidos</text>
          @if (data.recentOrders.length === 0) {
            <view class="card">
              <text class="line-meta">Todavía no hay pedidos</text>
            </view>
          } @else {
            <view class="card">
              @for (order of data.recentOrders; track order.id) {
                <pressable class="line" accessibilityRole="button" (press)="goOrders.emit()">
                  <view class="avatar">
                    <text class="avatar-text">{{ initial(order.customerName) }}</text>
                  </view>
                  <view class="line-text">
                    <text class="line-title">{{ order.customerName }}</text>
                    <text class="line-meta">{{ date(order.createdAt) }}</text>
                  </view>
                  <view class="right">
                    <text class="price">{{ money(order.total) }}</text>
                    <app-status-pill
                      [label]="orderStatus(order.status)"
                      [tone]="order.status === 'pending' ? 'warning' : 'neutral'"
                    />
                  </view>
                </pressable>
              }
            </view>
          }
        }
      </view>
    </scroll-view>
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
    .hero {
      gap: 2px;
      padding: 8px 0 4px;
    }
    .kicker {
      color: #9d3b2d;
      font-size: 12px;
      font-weight: 700;
    }
    .grid {
      gap: 10px;
    }
    .grid-row {
      flex-direction: row;
      gap: 10px;
    }
    .section {
      margin-top: 12px;
      color: #26201c;
      font-size: 16px;
      font-weight: 700;
    }
    .card {
      gap: 2px;
      padding: 4px 14px;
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
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 4px;
      background-color: #b7a99d;
    }
    .dot.warn {
      background-color: #a8681c;
    }
    .dot.danger {
      background-color: #b3352b;
    }
    .chevron {
      color: #b7a99d;
      font-size: 18px;
    }
    .avatar {
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 18px;
      background-color: #f6e7e2;
    }
    .avatar-text {
      color: #9d3b2d;
      font-size: 14px;
      font-weight: 700;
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
  `,
})
export class Dashboard implements OnInit {
  private readonly service = inject(DashboardService);
  protected readonly sync = inject(SyncService);

  readonly goOrders = output<void>();
  readonly goProducts = output<void>();
  readonly goOffers = output<void>();
  readonly goScammers = output<void>();

  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    // Primero la copia local: el resumen aparece al momento, sin esperar red.
    try {
      const cached = await this.service.cached();
      if (cached) {
        this.summary.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.summary.set(await this.service.load());
    } catch {
      if (!this.summary()) this.error.set('No se pudo cargar el resumen');
    } finally {
      this.loading.set(false);
    }
  }

  protected money = (value: number): string => moneyValue(value);
  protected count = (value: number): string => `${value}`;
  protected date = shortDate;
  protected orderStatus = (status: DashboardSummary['recentOrders'][number]['status']): string =>
    ORDER_STATUS_LABELS[status];
  protected statusLabel = (status: DashboardSummary['lowStock'][number]['status']): string =>
    STATUS_LABELS[status];

  protected initial(name: string): string {
    return name.trim().charAt(0).toUpperCase() || '?';
  }
}
