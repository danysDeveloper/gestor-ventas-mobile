import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { CatalogService } from '../core/catalog.service.ts';
import { STATUS_LABELS, money, type Product, type ProductStatus } from '../core/models/product.model.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { FilterChips } from '../ui/filter-chips.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { StatusPill, type PillTone } from '../ui/status-pill.ts';
import { ProductForm } from './product-form.ts';

const FILTERS = [
  { key: 'all', label: 'Todos' },
  { key: 'published', label: 'Publicados' },
  { key: 'paused', label: 'Pausados' },
  { key: 'draft', label: 'Borradores' },
  { key: 'low', label: 'Stock bajo' },
] as const;

/** Lista de productos con buscador y filtros. Tocar uno abre el detalle. */
@Component({
  selector: 'app-products',
  imports: [
    EmptyState,
    FilterChips,
    LoadingState,
    Pressable,
    ProductForm,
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
      <scroll-view class="scroll">
        <view class="list">
          @for (product of filtered(); track product.id) {
            <pressable
              class="row"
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
                <view class="tags">
                  <app-status-pill [label]="statusLabel(product)" [tone]="tone(product)" />
                  @if (isLow(product)) {
                    <app-status-pill [label]="stockLabel(product)" tone="danger" />
                  }
                </view>
              </view>
              <view class="right">
                <text class="price">{{ money(product.price) }}</text>
                @if (product.stock !== undefined && !isLow(product)) {
                  <text class="meta">{{ product.stock }} ud</text>
                }
              </view>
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
    .tags {
      flex-direction: row;
      gap: 6px;
      margin-top: 2px;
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
  `,
})
export class Products implements OnInit {
  private readonly catalog = inject(CatalogService);

  /** El usuario tocó un producto. */
  readonly select = output<string>();

  protected readonly filters = FILTERS;
  protected readonly products = signal<Product[]>([]);
  protected readonly creating = signal(false);
  protected readonly query = signal('');
  protected readonly filter = signal<string>('all');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const text = this.query().trim().toLowerCase();
    return this.products().filter((product) => {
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
    try {
      this.products.set(await this.catalog.list());
    } catch {
      this.error.set('Sin conexión y sin copia en el teléfono');
    } finally {
      this.loading.set(false);
    }
  }

  /** Cierra el formulario y recarga la lista con el producto nuevo. */
  protected closeForm(): void {
    this.creating.set(false);
    void this.load();
  }

  protected money = money;

  protected statusLabel(product: Product): string {
    return STATUS_LABELS[product.status];
  }

  protected tone(product: Product): PillTone {
    return product.status === 'published'
      ? 'success'
      : product.status === 'paused'
        ? 'warning'
        : 'neutral';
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
