import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from '@ng-native/components';
import { CatalogService, type ProductDetail as Detail } from '../core/catalog.service.ts';
import { STATUS_LABELS, commissionLabel, money } from '../core/models/product.model.ts';

/** Detalle de un producto: datos, precio, proveedor, canales y foto. */
@Component({
  selector: 'app-product-detail',
  imports: [ActivityIndicator, Image, Pressable, ScrollView, Text, View],
  template: `
    <view class="top">
      <pressable class="back" accessibilityRole="button" (press)="back.emit()">
        <text class="back-label">Volver</text>
      </pressable>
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
    } @else if (detail(); as data) {
      <scroll-view class="body">
        <view class="body-inner">
          @if (data.imageUrls[0]; as photo) {
            <image class="photo" [src]="photo" />
          }
          <text class="name">{{ data.product.name }}</text>
          <text class="sku">SKU: {{ data.product.sku }}</text>
          <text class="status">{{ statusLabel(data.product.status) }}</text>

          @if (data.product.description; as description) {
            <text class="description">{{ description }}</text>
          }

          <view class="fields">
            <view class="field">
              <text class="label">Precio público</text>
              <text class="value">{{ money(data.product.price) }}</text>
            </view>
            <view class="field">
              <text class="label">Comisión</text>
              <text class="value">{{ commission(data.product) }}</text>
            </view>
            <view class="field">
              <text class="label">Proveedor</text>
              <text class="value">{{ data.supplierName ?? '—' }}</text>
            </view>
            <view class="field">
              <text class="label">Canales</text>
              <text class="value">{{ channels(data.channelNames) }}</text>
            </view>
            <view class="field">
              <text class="label">Stock</text>
              <text class="value">{{ stock(data.product.stock) }}</text>
            </view>
          </view>
        </view>
      </scroll-view>
    } @else {
      <view class="state">
        <text class="empty">No se encontró el producto</text>
      </view>
    }
  `,
  styles: `
    :host {
      flex: 1;
      background-color: #f4efe9;
    }
    .top {
      padding: 8px 16px;
    }
    .back {
      align-self: flex-start;
      padding: 8px 12px;
      border-radius: 8px;
      background-color: #fffaf6;
    }
    .back-label {
      color: #9d3b2d;
      font-size: 15px;
      font-weight: 600;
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
    .body {
      flex: 1;
    }
    .body-inner {
      gap: 6px;
      padding: 0 16px 24px;
    }
    .photo {
      width: 100%;
      aspect-ratio: 4 / 3;
      margin-bottom: 10px;
      border-radius: 10px;
      background-color: #e7dfd7;
    }
    .name {
      color: #26201c;
      font-size: 22px;
      font-weight: 700;
    }
    .sku {
      color: #6b615c;
      font-size: 13px;
    }
    .status {
      color: #9d3b2d;
      font-size: 13px;
      font-weight: 600;
    }
    .description {
      margin-top: 8px;
      color: #26201c;
      font-size: 15px;
    }
    .fields {
      gap: 10px;
      margin-top: 14px;
      padding: 14px;
      border-radius: 10px;
      background-color: #fffaf6;
    }
    .field {
      flex-direction: row;
      justify-content: space-between;
      gap: 12px;
    }
    .label {
      color: #6b615c;
      font-size: 14px;
    }
    .value {
      color: #26201c;
      font-size: 14px;
      font-weight: 600;
      text-align: right;
    }
  `,
})
export class ProductDetail implements OnInit {
  private readonly catalog = inject(CatalogService);

  readonly productId = input.required<string>();
  readonly back = output<void>();

  protected readonly detail = signal<Detail | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.detail.set(await this.catalog.get(this.productId()));
    } catch {
      this.error.set('No se pudo cargar el producto');
    } finally {
      this.loading.set(false);
    }
  }

  protected money = money;
  protected commission = commissionLabel;
  protected statusLabel = (status: Detail['product']['status']): string => STATUS_LABELS[status];

  protected channels(names: string[]): string {
    return names.length ? names.join(', ') : '—';
  }

  protected stock(value?: number): string {
    return value === undefined ? '—' : String(value);
  }
}
