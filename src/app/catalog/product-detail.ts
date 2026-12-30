import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import {
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from '@ng-native/components';
import { Dialogs } from '@ng-native/device';
import { CatalogService, type ProductDetail as Detail } from '../core/catalog.service.ts';
import { STATUS_LABELS, commissionLabel, money } from '../core/models/product.model.ts';
import { downloadImagesMessage } from '../core/product-images.ts';
import { ProductImagesService } from '../core/product-images.service.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { StatusPill } from '../ui/status-pill.ts';
import { ProductPublicationDialog } from './product-publication-dialog.ts';
import { chooseProductStatus, productStatusTone } from './product-status.ts';

/** Detalle de un producto: datos, precio, proveedor, canales y foto. */
@Component({
  selector: 'app-product-detail',
  imports: [
    Image,
    LoadingState,
    Pressable,
    ProductPublicationDialog,
    ScrollView,
    StatusPill,
    Text,
    View,
  ],
  template: `
    <view class="top">
      <pressable class="back" accessibilityRole="button" (press)="back.emit()">
        <text class="back-label">Volver</text>
      </pressable>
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
    } @else if (detail(); as data) {
      <scroll-view class="body">
        <view class="body-inner">
          @if (data.imageUrls[0]; as photo) {
            <image class="photo" [src]="photo" />
          }
          <text class="name">{{ data.product.name }}</text>
          <text class="sku">SKU: {{ data.product.sku }}</text>
          <pressable
            class="status-button"
            accessibilityRole="button"
            testID="detail-status"
            [accessibilityLabel]="'Cambiar estado de ' + data.product.name"
            (press)="changeStatus()"
          >
            <app-status-pill
              [label]="statusLabel(data.product.status)"
              [tone]="tone(data.product.status)"
            />
          </pressable>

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

          <view class="actions">
            <pressable
              class="action"
              accessibilityRole="button"
              testID="detail-publication"
              (press)="publishing.set(data.product)"
            >
              <text class="action-label">Anuncio para Revolico</text>
            </pressable>
            <pressable
              class="action secondary"
              accessibilityRole="button"
              testID="detail-download"
              [disabled]="downloading()"
              (press)="download(data.product)"
            >
              <text class="action-label secondary">{{
                downloading() ? 'Descargando…' : 'Descargar imágenes'
              }}</text>
            </pressable>
          </view>

          @if (notice(); as message) {
            <text class="notice" testID="detail-notice">{{ message }}</text>
          }
        </view>
      </scroll-view>

      @if (publishing(); as product) {
        <app-product-publication-dialog [product]="product" (closed)="publishing.set(null)" />
      }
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
    .status-button {
      align-self: flex-start;
      padding: 2px 0;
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
    .actions {
      gap: 8px;
      margin-top: 16px;
    }
    .action {
      align-items: center;
      padding: 12px;
      border-radius: 12px;
      background-color: #9d3b2d;
    }
    .action.secondary {
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .action:disabled {
      background-color: #efe7e0;
    }
    .action-label {
      color: #ffffff;
      font-size: 15px;
      font-weight: 700;
    }
    .action-label.secondary {
      color: #9d3b2d;
    }
    .notice {
      margin-top: 4px;
      color: #21763c;
      font-size: 14px;
      font-weight: 600;
    }
  `,
})
export class ProductDetail implements OnInit {
  private readonly catalog = inject(CatalogService);
  private readonly images = inject(ProductImagesService);
  private readonly dialogs = inject(Dialogs);

  readonly productId = input.required<string>();
  readonly back = output<void>();

  protected readonly detail = signal<Detail | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly publishing = signal<Detail['product'] | null>(null);
  protected readonly downloading = signal(false);
  protected readonly statusBusy = signal(false);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    // Primero la copia local: el producto aparece al momento, sin esperar red.
    try {
      const cached = await this.catalog.cachedGet(this.productId());
      if (cached) {
        this.detail.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.detail.set(await this.catalog.get(this.productId()));
    } catch {
      if (!this.detail()) this.error.set('No se pudo cargar el producto');
    } finally {
      this.loading.set(false);
    }
  }

  protected money = money;
  protected commission = commissionLabel;
  protected statusLabel = (status: Detail['product']['status']): string => STATUS_LABELS[status];

  protected tone(status: Detail['product']['status']) {
    return productStatusTone(status);
  }

  protected async changeStatus(): Promise<void> {
    const current = this.detail();
    if (!current || this.statusBusy()) return;
    this.statusBusy.set(true);
    try {
      const next = await chooseProductStatus(this.dialogs, current.product);
      if (!next) return;
      await this.catalog.updateStatus(current.product.id, next);
      this.detail.set({ ...current, product: { ...current.product, status: next } });
      this.notice.set('Estado actualizado');
    } catch {
      this.notice.set('No se pudo actualizar el estado');
    } finally {
      this.statusBusy.set(false);
    }
  }

  protected async download(product: Detail['product']): Promise<void> {
    if (this.downloading()) return;
    this.downloading.set(true);
    try {
      this.notice.set(downloadImagesMessage(await this.images.saveToGallery(product)));
    } catch {
      this.notice.set('No se pudieron descargar las imágenes');
    } finally {
      this.downloading.set(false);
    }
  }

  protected channels(names: string[]): string {
    return names.length ? names.join(', ') : '—';
  }

  protected stock(value?: number): string {
    return value === undefined ? '—' : String(value);
  }
}
