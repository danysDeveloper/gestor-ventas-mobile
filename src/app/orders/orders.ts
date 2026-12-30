import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { ORDER_STATUS_LABELS } from '../core/order-state.ts';
import { money } from '../core/models/product.model.ts';
import { shortDate, type Order } from '../core/models/order.model.ts';
import { OrdersService } from '../core/orders.service.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { FilterChips } from '../ui/filter-chips.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { StatusPill, type PillTone } from '../ui/status-pill.ts';
import { OrderForm } from './order-form.ts';

const FILTERS = [
  { key: 'all', label: 'Todos' },
  { key: 'pending', label: 'Pendientes' },
  { key: 'sent_to_supplier', label: 'En proveedor' },
  { key: 'shipped', label: 'Enviados' },
  { key: 'delivered', label: 'Entregados' },
  { key: 'cancelled', label: 'Cancelados' },
] as const;

/** Pedidos con buscador y filtros por estado. */
@Component({
  selector: 'app-orders',
  imports: [
    EmptyState,
    FilterChips,
    LoadingState,
    OrderForm,
    Pressable,
    ScrollView,
    StatusPill,
    Text,
    TextInput,
    View,
  ],
  template: `
    @if (creating()) {
      <app-order-form (saved)="closeForm()" (cancel)="closeForm()" />
    } @else {
    <view class="head">
      <text-input
        testID="order-search"
        class="input"
        accessibilityLabel="Buscar pedido"
        placeholder="Buscar por cliente o teléfono"
        autoCapitalize="none"
        [value]="query()"
        (changeText)="query.set($event)"
      />
      <pressable
        class="add"
        accessibilityRole="button"
        testID="new-order"
        (press)="creating.set(true)"
      >
        <text class="add-label">+ Nuevo</text>
      </pressable>
    </view>
    <app-filter-chips [options]="filters" [selected]="filter()" (select)="filter.set($event)" />

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <app-empty-state
        glyph="!"
        title="No se pudieron cargar los pedidos"
        [hint]="error() ?? ''"
        actionLabel="Reintentar"
        (action)="load()"
      />
    } @else if (filtered().length === 0) {
      <app-empty-state
        glyph="▤"
        [title]="query().trim() || filter() !== 'all' ? 'Ningún pedido coincide' : 'No hay pedidos'"
        [hint]="query().trim() || filter() !== 'all' ? 'Cambia el filtro o la búsqueda' : 'Pulsa + Nuevo para crear el primero'"
      />
    } @else {
      <text class="count">{{ filtered().length }} pedidos</text>
      <scroll-view class="scroll">
        <view class="list">
          @for (order of filtered(); track order.id) {
            <pressable
              class="row"
              accessibilityRole="button"
              [testID]="'order-' + order.id"
              (press)="select.emit(order.id)"
            >
              <view class="avatar">
                <text class="avatar-text">{{ initial(order.customerName) }}</text>
              </view>
              <view class="row-text">
                <text class="customer">{{ order.customerName }}</text>
                <text class="meta">{{ date(order.createdAt) }}</text>
                <view class="tags">
                  <app-status-pill [label]="statusLabel(order)" [tone]="tone(order)" />
                </view>
              </view>
              <text class="total">{{ money(order.total) }}</text>
            </pressable>
          }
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
      flex-direction: row;
      align-items: center;
      gap: 8px;
      padding: 0 16px 10px;
    }
    .add {
      padding: 11px 14px;
      border-radius: 12px;
      background-color: #9d3b2d;
    }
    .add-label {
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
    }
    .input {
      flex: 1;
      padding: 11px 14px;
      border-radius: 12px;
      border-width: 1px;
      border-color: #e7ddd4;
      background-color: #fffaf6;
      color: #26201c;
      font-size: 15px;
    }
    .count {
      padding: 0 18px 8px;
      color: #6b615c;
      font-size: 12px;
      font-weight: 600;
    }
    .scroll {
      flex: 1;
    }
    .list {
      gap: 8px;
      padding: 0 16px 24px;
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
    .avatar {
      align-items: center;
      justify-content: center;
      width: 42px;
      height: 42px;
      border-radius: 21px;
      background-color: #f6e7e2;
    }
    .avatar-text {
      color: #9d3b2d;
      font-size: 16px;
      font-weight: 700;
    }
    .row-text {
      flex: 1;
      gap: 3px;
    }
    .customer {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .meta {
      color: #6b615c;
      font-size: 12px;
    }
    .tags {
      flex-direction: row;
      margin-top: 2px;
    }
    .total {
      color: #26201c;
      font-size: 15px;
      font-weight: 700;
    }
  `,
})
export class Orders implements OnInit {
  private readonly ordersService = inject(OrdersService);

  /** El usuario tocó un pedido. */
  readonly select = output<string>();

  protected readonly filters = FILTERS;
  protected readonly orders = signal<Order[]>([]);
  protected readonly creating = signal(false);
  protected readonly query = signal('');
  protected readonly filter = signal<string>('all');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const text = this.query().trim().toLowerCase();
    return this.orders().filter((order) => {
      if (this.filter() !== 'all' && order.status !== this.filter()) return false;
      if (!text) return true;
      return `${order.customerName} ${order.customerPhone ?? ''}`.toLowerCase().includes(text);
    });
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    // Primero la copia local: la lista aparece al momento, sin esperar red.
    try {
      const cached = await this.ordersService.cached();
      if (cached.length > 0) {
        this.orders.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.orders.set(await this.ordersService.list());
    } catch {
      if (this.orders().length === 0) this.error.set('Sin conexión y sin copia en el teléfono');
    } finally {
      this.loading.set(false);
    }
  }

  /** Cierra el formulario y recarga la lista con el pedido nuevo. */
  protected closeForm(): void {
    this.creating.set(false);
    void this.load();
  }

  protected money = money;
  protected date = shortDate;

  protected statusLabel(order: Order): string {
    return ORDER_STATUS_LABELS[order.status];
  }

  protected tone(order: Order): PillTone {
    if (order.status === 'cancelled' || order.status === 'returned') return 'danger';
    if (order.status === 'pending') return 'warning';
    if (order.status === 'delivered') return 'success';
    return 'primary';
  }

  protected initial(name: string): string {
    return name.trim().charAt(0).toUpperCase() || '?';
  }
}
