import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { Pressable, ScrollView, Text, View } from '@ng-native/components';
import type { FollowUpPrefill } from '../core/models/follow-up.model.ts';
import { money } from '../core/models/product.model.ts';
import {
  lineTotal,
  shortDate,
  type OrderStatus,
  type OrderWithItems,
} from '../core/models/order.model.ts';
import { ORDER_FLOW, ORDER_STATUS_LABELS, canTransition } from '../core/order-state.ts';
import { OrdersService } from '../core/orders.service.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { FollowUpForm } from '../follow-ups/follow-up-form.ts';
import { LoadingState } from '../ui/loading-state.ts';

/** Detalle de pedido: items, totales y los cambios de estado permitidos. */
@Component({
  selector: 'app-order-detail',
  imports: [
    FollowUpForm,
    LoadingState,
    Pressable,
    ScrollView,
    Text,
    View,
  ],
  template: `
    @if (creatingFollowUp()) {
      <app-follow-up-form
        [prefill]="followUpPrefill()"
        (saved)="creatingFollowUp.set(false)"
        (cancel)="creatingFollowUp.set(false)"
      />
    } @else {
    <view class="top">
      <pressable class="back" accessibilityRole="button" (press)="back.emit()">
        <text class="back-label">Volver</text>
      </pressable>
      @if (!sync.online()) {
        <text class="offline">Sin conexión</text>
      }
    </view>

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <view class="state">
        <text class="error">{{ error() }}</text>
        <pressable class="retry" accessibilityRole="button" (press)="load()">
          <text class="retry-label">Reintentar</text>
        </pressable>
      </view>
    } @else if (order(); as data) {
      <scroll-view class="body">
        <view class="body-inner">
          <text class="name">{{ data.customerName }}</text>
          <text class="meta">{{ statusLabel(data.status) }} · {{ date(data.createdAt) }}</text>
          @if (data.notes; as notes) {
            <text class="notes">{{ notes }}</text>
          }

          <view class="items">
            @for (item of data.items; track item.id) {
              <view class="item">
                <text class="item-name">{{ item.productName }}</text>
                <text class="item-meta">
                  {{ item.quantity }} × {{ money(item.unitPrice) }} = {{ money(total(item)) }}
                </text>
              </view>
            }
          </view>

          <view class="totals">
            <view class="total-row">
              <text class="total-label">Subtotal</text>
              <text class="total-value">{{ money(data.subtotal) }}</text>
            </view>
            <view class="total-row">
              <text class="total-label">Total</text>
              <text class="total-value">{{ money(data.total) }}</text>
            </view>
          </view>

          @if (flows().length > 0) {
            <view class="actions">
              <text class="actions-title">Cambiar estado</text>
              @for (status of flows(); track status) {
                <pressable
                  class="action"
                  accessibilityRole="button"
                  [testID]="'to-' + status"
                  (press)="change(status)"
                >
                  <text class="action-label">{{ statusLabel(status) }}</text>
                </pressable>
              }
            </view>
          }

          <view class="actions">
            <text class="actions-title">Después de la compra</text>
            <pressable
              class="action"
              accessibilityRole="button"
              testID="order-follow-up"
              (press)="creatingFollowUp.set(true)"
            >
              <text class="action-label">Crear seguimiento</text>
            </pressable>
          </view>

          @if (saved()) {
            <text class="saved">Estado guardado. Se enviará al volver la red.</text>
          }
        </view>
      </scroll-view>
    } @else {
      <view class="state">
        <text class="empty">No se encontró el pedido</text>
      </view>
    }
    }
  `,
  styles: `
    :host {
      flex: 1;
      background-color: #f4efe9;
    }
    .top {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 8px 16px;
    }
    .back {
      padding: 8px 12px;
      border-radius: 8px;
      background-color: #fffaf6;
    }
    .back-label {
      color: #9d3b2d;
      font-size: 15px;
      font-weight: 600;
    }
    .offline {
      color: #b3352b;
      font-size: 13px;
    }
    .state {
      align-items: center;
      gap: 12px;
      padding: 24px;
    }
    .error {
      color: #b3352b;
      font-size: 15px;
      text-align: center;
    }
    .empty {
      color: #6b615c;
      font-size: 15px;
    }
    .retry {
      padding: 10px 16px;
      border-radius: 8px;
      background-color: #9d3b2d;
    }
    .retry-label {
      color: #ffffff;
      font-size: 15px;
      font-weight: 600;
    }
    .body {
      flex: 1;
    }
    .body-inner {
      gap: 4px;
      padding: 0 16px 24px;
    }
    .name {
      color: #26201c;
      font-size: 22px;
      font-weight: 700;
    }
    .meta {
      color: #6b615c;
      font-size: 13px;
    }
    .notes {
      margin-top: 8px;
      color: #26201c;
      font-size: 15px;
    }
    .items {
      gap: 8px;
      margin-top: 14px;
      padding: 14px;
      border-radius: 10px;
      background-color: #fffaf6;
    }
    .item {
      gap: 2px;
    }
    .item-name {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .item-meta {
      color: #6b615c;
      font-size: 13px;
    }
    .totals {
      gap: 6px;
      margin-top: 10px;
      padding: 14px;
      border-radius: 10px;
      background-color: #fffaf6;
    }
    .total-row {
      flex-direction: row;
      justify-content: space-between;
    }
    .total-label {
      color: #6b615c;
      font-size: 14px;
    }
    .total-value {
      color: #26201c;
      font-size: 14px;
      font-weight: 600;
    }
    .actions {
      gap: 8px;
      margin-top: 16px;
    }
    .actions-title {
      color: #6b615c;
      font-size: 14px;
    }
    .action {
      align-items: center;
      padding: 12px;
      border-radius: 8px;
      background-color: #9d3b2d;
    }
    .action-label {
      color: #ffffff;
      font-size: 15px;
      font-weight: 600;
    }
    .saved {
      margin-top: 10px;
      color: #6b615c;
      font-size: 13px;
    }
  `,
})
export class OrderDetail implements OnInit {
  private readonly ordersService = inject(OrdersService);
  protected readonly sync = inject(SyncService);

  readonly orderId = input.required<string>();
  readonly back = output<void>();

  protected readonly order = signal<OrderWithItems | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal(false);
  protected readonly creatingFollowUp = signal(false);

  /** Precarga del seguimiento de postventa con los datos del pedido. */
  protected readonly followUpPrefill = computed<FollowUpPrefill | null>(() => {
    const data = this.order();
    if (!data) return null;
    return {
      customerId: data.customerId,
      orderId: data.id,
      customerName: data.customerName,
      phone: data.customerPhone,
      kind: 'postventa',
      subject: data.items.map((item) => item.productName).join(', ') || undefined,
    };
  });

  /** Cambios permitidos desde el estado actual. */
  protected readonly flows = computed<OrderStatus[]>(() => {
    const data = this.order();
    if (!data) return [];
    return ORDER_FLOW.filter((status) => canTransition(data.status, status)).concat(
      (['cancelled', 'returned'] as OrderStatus[]).filter((status) =>
        canTransition(data.status, status),
      ),
    );
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    // Primero la copia local: el pedido aparece al momento, sin esperar red.
    try {
      const cached = await this.ordersService.cachedGet(this.orderId());
      if (cached) {
        this.order.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.order.set(await this.ordersService.get(this.orderId()));
    } catch {
      if (!this.order()) this.error.set('No se pudo cargar el pedido');
    } finally {
      this.loading.set(false);
    }
  }

  protected async change(status: OrderStatus): Promise<void> {
    const data = this.order();
    if (!data || !canTransition(data.status, status)) return;

    try {
      await this.ordersService.updateStatus(data.id, status);
      this.saved.set(true);
      await this.load();
    } catch {
      this.error.set('No se pudo guardar el cambio');
    }
  }

  protected money = money;
  protected date = shortDate;
  protected total = lineTotal;
  protected statusLabel = (status: OrderStatus): string => ORDER_STATUS_LABELS[status];
}
