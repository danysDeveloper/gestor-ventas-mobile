import { Component, OnInit, inject, output, signal } from '@angular/core';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from '@ng-native/components';
import { CatalogService } from '../core/catalog.service.ts';
import { STATUS_LABELS, money, type Product } from '../core/models/product.model.ts';

/** Lista de productos: nombre, SKU, precio y estado. Tocar uno abre el detalle. */
@Component({
  selector: 'app-products',
  imports: [ActivityIndicator, Pressable, ScrollView, Text, View],
  template: `
    <view class="header">
      <text class="title">Productos</text>
      <text class="count">{{ products().length }} en total</text>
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
    } @else if (products().length === 0) {
      <view class="state">
        <text class="empty">No hay productos</text>
      </view>
    } @else {
      <scroll-view class="list">
        <view class="list-inner">
          @for (product of products(); track product.id) {
            <pressable
              class="row"
              accessibilityRole="button"
              [testID]="'product-' + product.id"
              (press)="select.emit(product.id)"
            >
              <text class="name">{{ product.name }}</text>
              <text class="meta">SKU: {{ product.sku }}</text>
              <view class="row-bottom">
                <text class="price">{{ money(product.price) }}</text>
                <text class="status">{{ statusLabel(product.status) }}</text>
              </view>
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
    .name {
      color: #26201c;
      font-size: 16px;
      font-weight: 600;
    }
    .meta {
      color: #6b615c;
      font-size: 13px;
    }
    .row-bottom {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      margin-top: 4px;
    }
    .price {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .status {
      color: #9d3b2d;
      font-size: 13px;
    }
  `,
})
export class Products implements OnInit {
  private readonly catalog = inject(CatalogService);

  /** El usuario tocó un producto. */
  readonly select = output<string>();

  protected readonly products = signal<Product[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.products.set(await this.catalog.list());
    } catch {
      this.error.set('No se pudieron cargar los productos');
    } finally {
      this.loading.set(false);
    }
  }

  protected money = money;
  protected statusLabel = (status: Product['status']): string => STATUS_LABELS[status];
}
