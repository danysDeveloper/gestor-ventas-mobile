import { Component, OnInit, inject, output, signal } from '@angular/core';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from '@ng-native/components';
import { ORDER_STATUS_LABELS } from '../core/order-state.ts';
import { money } from '../core/models/product.model.ts';
import { shortDate, type Order } from '../core/models/order.model.ts';
import { OrdersService } from '../core/orders.service.ts';

/** Pedidos: cliente, estado, total y fecha. Tocar uno abre el detalle. */
@Component({
  selector: 'app-orders',
  imports: [ActivityIndicator, Pressable, ScrollView, Text, View],
  template: `
    <view class="header">
      <text class="title">Pedidos</text>
      <text class="count">{{ orders().length }} en total</text>
    </view>

    @if (loading()) {
      <activity-indicator class="spinner" />
    } @else if (error()) {
      <view class="state">
        <text class="error">{{ error() }}</text>
        <pressable class="retry" accessibilityRole="button" (press)="load()">
          <text class="retry-label">Reintentar</text>
        </pressable>
      </view>
    } @else if (orders().length === 0) {
      <view class="state">
        <text class="empty">No hay pedidos</text>
      </view>
    } @else {
      <scroll-view class="list">
        <view class="list-inner">
          @for (order of orders(); track order.id) {
            <pressable
              class="row"
              accessibilityRole="button"
              [testID]="'order-' + order.id"
              (press)="select.emit(order.id)"
            >
              <text class="customer">{{ order.customerName }}</text>
              <text class="meta">{{ statusLabel(order.status) }} · {{ date(order.createdAt) }}</text>
              <text class="total">{{ money(order.total) }}</text>
            </pressable>
          }
        </view>
      </scroll-view>
    }
  `,
  styles: `
    :host {
      flex: 1;
      background-color: #f4efe9;
    }
    .header {
      gap: 2px;
      padding: 16px 20px;
    }
    .title {
      color: #26201c;
      font-size: 24px;
      font-weight: 700;
    }
    .count {
      color: #6b615c;
      font-size: 14px;
    }
    .spinner {
      margin-top: 24px;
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
    .list {
      flex: 1;
    }
    .list-inner {
      gap: 10px;
      padding: 0 16px 24px;
    }
    .row {
      gap: 4px;
      padding: 14px;
      border-radius: 10px;
      background-color: #fffaf6;
    }
    .customer {
      color: #26201c;
      font-size: 16px;
      font-weight: 600;
    }
    .meta {
      color: #6b615c;
      font-size: 13px;
    }
    .total {
      margin-top: 4px;
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
  `,
})
export class Orders implements OnInit {
  private readonly ordersService = inject(OrdersService);

  /** El usuario tocó un pedido. */
  readonly select = output<string>();

  protected readonly orders = signal<Order[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.orders.set(await this.ordersService.list());
    } catch {
      this.error.set('No se pudieron cargar los pedidos');
    } finally {
      this.loading.set(false);
    }
  }

  protected money = money;
  protected date = shortDate;
  protected statusLabel = (status: Order['status']): string => ORDER_STATUS_LABELS[status];
}
