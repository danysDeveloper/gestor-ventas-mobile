import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { Dialogs } from '@ng-native/device';
import { CatalogService } from '../core/catalog.service.ts';
import { STATUS_LABELS, money, type Product, type ProductStatus } from '../core/models/product.model.ts';
import { downloadImagesMessage } from '../core/product-images.ts';
import { ProductImagesService } from '../core/product-images.service.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { FilterChips } from '../ui/filter-chips.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { StatusPill } from '../ui/status-pill.ts';
import { ProductForm } from './product-form.ts';
import { ProductPublicationDialog } from './product-publication-dialog.ts';
import { chooseProductStatus, productStatusTone } from './product-status.ts';

const FILTERS = [
  { key: 'all', label: 'Todos' },
  { key: 'published', label: 'Publicados' },
  { key: 'paused', label: 'Pausados' },
  { key: 'draft', label: 'Borradores' },
  { key: 'low', label: 'Stock bajo' },
] as const;

/**
 * Lista de productos con buscador y filtros. Tocar uno abre el detalle; cada
 * tarjeta permite cambiar el estado, abrir el anuncio y descargar las fotos.
 */
@Component({
  selector: 'app-products',
  imports: [
    EmptyState,
    FilterChips,
    LoadingState,
    Pressable,
    ProductForm,
    ProductPublicationDialog,
    ScrollView,
    StatusPill,
    Text,
    TextInput,
    View,
  ],
  template: `
    @if (creating()) {
      <app-product-form (saved)="closeForm()" (cancel)="closeForm()" />
    } @else {
    <view class="head">
      <text-input
        testID="product-search"
        class="input"
        accessibilityLabel="Buscar producto"
        placeholder="Buscar por nombre o SKU"
        autoCapitalize="none"
        [value]="query()"
        (changeText)="query.set($event)"
      />
      <pressable
        class="add"
        accessibilityRole="button"
        testID="new-product"
        (press)="creating.set(true)"
      >
        <text class="add-label">+ Nuevo</text>
      </pressable>
    </view>
    <app-filter-chips [options]="filters" [selected]="filter()" (select)="filter.set($event)" />

    @if (notice(); as message) {
      <text class="notice" testID="products-notice">{{ message }}</text>
    }

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <app-empty-state
        glyph="!"
        title="No se pudieron cargar los productos"
        [hint]="error() ?? ''"
        actionLabel="Reintentar"
        (action)="load()"
      />
    } @else if (filtered().length === 0) {
      <app-empty-state
        glyph="◫"
        [title]="query().trim() || filter() !== 'all' ? 'Ningún producto coincide' : 'No hay productos'"
        [hint]="query().trim() || filter() !== 'all' ? 'Cambia el filtro o la búsqueda' : 'Pulsa + Nuevo para crear el primero'"
      />
    } @else {
      <text class="count">{{ filtered().length }} productos</text>
      <scroll-view class="scroll" testID="products-scroll">
        <view class="list">
          @for (product of filtered(); track product.id) {
            <view class="row">
              <pressable
                class="main"
                accessibilityRole="button"
                [testID]="'product-' + product.id"
                (press)="select.emit(product.id)"
              >
                <view class="avatar">
                  <text class="avatar-text">{{ initial(product.name) }}</text>
                </view>
                <view class="row-text">
                  <text class="name">{{ product.name }}</text>
                  <text class="meta">{{ product.sku }}</text>
                </view>
                <view class="right">
                  <text class="price">{{ money(product.price) }}</text>
                  @if (product.stock !== undefined && !isLow(product)) {
                    <text class="meta">{{ product.stock }} ud</text>
                  }
                </view>
              </pressable>
              <view class="card-footer">
                <pressable
                  class="status-button"
                  accessibilityRole="button"
                  [testID]="'product-status-' + product.id"
                  [accessibilityLabel]="'Cambiar estado de ' + product.name"
                  (press)="changeStatus(product)"
                >
                  <app-status-pill [label]="statusLabel(product)" [tone]="tone(product)" />
                </pressable>
                @if (isLow(product)) {
                  <app-status-pill [label]="stockLabel(product)" tone="danger" />
                }
                <view class="actions">
                  <pressable
                    class="action"
                    accessibilityRole="button"
                    [testID]="'product-publication-' + product.id"
                    (press)="publishing.set(product)"
                  >
                    <text class="action-label">Anuncio</text>
                  </pressable>
                  <pressable
                    class="action"
                    accessibilityRole="button"
                    [testID]="'product-download-' + product.id"
                    [disabled]="downloadingId() !== null"
                    (press)="download(product)"
                  >
                    <text class="action-label">{{
                      downloadingId() === product.id ? 'Descargando…' : 'Descargar'
                    }}</text>
                  </pressable>
                </view>
              </view>
            </view>
          }
        </view>
      </scroll-view>
    }

    @if (publishing(); as product) {
      <app-product-publication-dialog [product]="product" (closed)="publishing.set(null)" />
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
    .notice {
      padding: 0 18px 8px;
      color: #21763c;
      font-size: 13px;
      font-weight: 600;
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
      gap: 6px;
      padding: 12px 14px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .main {
      flex-direction: row;
      align-items: center;
      gap: 12px;
    }
    .avatar {
      align-items: center;
      justify-content: center;
      width: 42px;
      height: 42px;
      border-radius: 12px;
      background-color: #efe7e0;
    }
    .avatar-text {
      color: #6b615c;
      font-size: 16px;
      font-weight: 700;
    }
    .row-text {
      flex: 1;
      gap: 3px;
    }
    .name {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .meta {
      color: #6b615c;
      font-size: 12px;
    }
    .right {
      align-items: flex-end;
      gap: 2px;
    }
    .price {
      color: #26201c;
      font-size: 15px;
      font-weight: 700;
    }
    .card-footer {
      flex-direction: row;
      align-items: center;
      gap: 6px;
    }
    .status-button {
      padding: 4px 2px;
    }
    .actions {
      flex: 1;
      flex-direction: row;
      justify-content: flex-end;
      gap: 6px;
    }
    .action {
      padding: 7px 10px;
      border-radius: 9px;
      background-color: #f6e7e2;
    }
    .action:disabled {
      background-color: #efe7e0;
    }
    .action-label {
      color: #9d3b2d;
      font-size: 12px;
      font-weight: 700;
    }
  `,
})
export class Products implements OnInit {
  private readonly catalog = inject(CatalogService);
  private readonly images = inject(ProductImagesService);
  private readonly dialogs = inject(Dialogs);

  /** El usuario tocó un producto. */
  readonly select = output<string>();

  protected readonly filters = FILTERS;
  protected readonly products = signal<Product[]>([]);
  protected readonly creating = signal(false);
  protected readonly query = signal('');
  protected readonly filter = signal<string>('all');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly notice = signal<string | null>(null);
  protected readonly publishing = signal<Product | null>(null);
  protected readonly downloadingId = signal<string | null>(null);
  protected readonly statusBusy = signal(false);

  /** Más reciente primero, como la web; después búsqueda y filtro. */
  protected readonly filtered = computed(() => {
    const text = this.query().trim().toLowerCase();
    return [...this.products()]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .filter((product) => {
        if (text && !`${product.name} ${product.sku}`.toLowerCase().includes(text)) return false;
        switch (this.filter()) {
          case 'low':
            return product.stock !== undefined && product.stock <= 5 && product.status !== 'draft';
          case 'all':
            return true;
          default:
            return product.status === this.filter();
        }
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
      const cached = await this.catalog.cached();
      if (cached.length > 0) {
        this.products.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.products.set(await this.catalog.list());
    } catch {
      if (this.products().length === 0) this.error.set('Sin conexión y sin copia en el teléfono');
    } finally {
      this.loading.set(false);
    }
  }

  /** Cierra el formulario y recarga la lista con el producto nuevo. */
  protected closeForm(): void {
    this.creating.set(false);
    void this.load();
  }

  protected async changeStatus(product: Product): Promise<void> {
    if (this.statusBusy()) return;
    this.statusBusy.set(true);
    try {
      const next = await chooseProductStatus(this.dialogs, product);
      if (!next) return;
      await this.catalog.updateStatus(product.id, next);
      this.products.update((items) =>
        items.map((item) => (item.id === product.id ? { ...item, status: next } : item)),
      );
      this.notice.set('Estado actualizado');
    } catch {
      this.notice.set('No se pudo actualizar el estado');
    } finally {
      this.statusBusy.set(false);
    }
  }

  protected async download(product: Product): Promise<void> {
    if (this.downloadingId() !== null) return;
    this.downloadingId.set(product.id);
    try {
      this.notice.set(downloadImagesMessage(await this.images.saveToGallery(product)));
    } catch {
      this.notice.set('No se pudieron descargar las imágenes');
    } finally {
      this.downloadingId.set(null);
    }
  }

  protected money = money;

  protected statusLabel(product: Product): string {
    return STATUS_LABELS[product.status];
  }

  protected tone(product: Product) {
    return productStatusTone(product.status);
  }

  protected isLow(product: Product): boolean {
    return product.stock !== undefined && product.stock <= 5 && product.status !== 'draft';
  }

  protected stockLabel(product: Product): string {
    return product.stock === 0 ? 'Agotado' : `${product.stock} ud`;
  }

  protected initial(name: string): string {
    return name.trim().charAt(0).toUpperCase() || '?';
  }
}

export type { ProductStatus };
