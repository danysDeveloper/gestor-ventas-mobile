import { Component, computed, input, output, signal } from '@angular/core';
import { Pressable, Text, TextInput, View } from '@ng-native/components';
import type { Product } from '../core/models/product.model.ts';
import { ChoiceField, type ChoiceOption } from '../ui/choice-field.ts';

export interface PickerSupplier {
  id: string;
  name: string;
}

/** Filas que se pintan de una vez; el resto sale con «Mostrar más». */
const PAGE_SIZE = 30;

/**
 * Selector múltiple de productos inline: selector simple de proveedor, buscador
 * y lista con marca. Tocar un producto lo agrega al pedido al momento.
 * La lista se pinta por páginas para que abra rápido con catálogos grandes.
 */
@Component({
  selector: 'app-product-picker',
  imports: [ChoiceField, Pressable, Text, TextInput, View],
  template: `
    <view class="picker">
      <app-choice-field
        label="Proveedor"
        testID="product-picker-supplier"
        [options]="supplierOptions()"
        [selected]="supplierId()"
        (select)="chooseSupplier($event)"
      />
      <view class="field">
        <text class="field-label">Productos</text>
        <text-input
          class="input"
          accessibilityLabel="Buscar producto"
          placeholder="Buscar producto"
          autoCapitalize="none"
          testID="product-picker-search"
          [value]="query()"
          (changeText)="search($event)"
        />
      </view>
      <view class="list">
        @if (visible().length === 0) {
          <text class="hint">No hay productos que coincidan.</text>
        }
        @for (product of shown(); track product.id) {
          <pressable
            class="row"
            [class.added]="isAdded(product.id)"
            accessibilityRole="button"
            [accessibilityState]="{ disabled: isAdded(product.id), selected: isAdded(product.id) }"
            [testID]="'product-picker-' + product.id"
            (press)="pick(product.id)"
          >
            <text class="mark" [class.mark-on]="isAdded(product.id)">{{
              isAdded(product.id) ? '✓' : ''
            }}</text>
            <text class="row-label">{{ label(product) }}</text>
            @if (isAdded(product.id)) {
              <text class="hint">Ya agregado</text>
            }
          </pressable>
        }
        @if (hiddenCount() > 0) {
          <pressable
            class="more"
            accessibilityRole="button"
            testID="product-picker-more"
            (press)="showMore()"
          >
            <text class="more-label">Mostrar más ({{ hiddenCount() }})</text>
          </pressable>
        }
      </view>
    </view>
  `,
  styles: `
    :host {
      display: flex;
    }
    .picker {
      gap: 8px;
    }
    .field {
      gap: 5px;
    }
    .field-label {
      color: #6b615c;
      font-size: 12px;
      font-weight: 700;
    }
    .input {
      padding: 11px 14px;
      border-radius: 12px;
      border-width: 1px;
      border-color: #e7ddd4;
      background-color: #fffaf6;
      color: #26201c;
      font-size: 15px;
    }
    .list {
      gap: 6px;
      padding: 8px;
      border-radius: 12px;
      border-width: 1px;
      border-color: #e7ddd4;
      background-color: #fffaf6;
    }
    .row {
      flex-direction: row;
      align-items: center;
      gap: 10px;
      padding: 10px;
      border-radius: 10px;
      background-color: #ffffff;
      border-width: 1px;
      border-color: #efe7e0;
    }
    .row.added {
      opacity: 0.6;
    }
    .mark {
      width: 22px;
      height: 22px;
      border-radius: 6px;
      border-width: 1px;
      border-color: #d8c8bf;
      background-color: #ffffff;
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      text-align: center;
    }
    .mark-on {
      border-color: #9d3b2d;
      background-color: #9d3b2d;
    }
    .row-label {
      flex: 1;
      color: #26201c;
      font-size: 14px;
      font-weight: 600;
    }
    .hint {
      color: #6b615c;
      font-size: 12px;
    }
    .more {
      align-items: center;
      padding: 10px;
      border-radius: 10px;
      background-color: #f6e7e2;
    }
    .more-label {
      color: #9d3b2d;
      font-size: 13px;
      font-weight: 700;
    }
  `,
})
export class ProductPicker {
  readonly products = input.required<readonly Product[]>();
  readonly suppliers = input<readonly PickerSupplier[]>([]);
  /** Productos ya agregados al pedido. */
  readonly addedIds = input<readonly string[]>([]);
  readonly picked = output<string>();

  protected readonly query = signal('');
  protected readonly supplierId = signal('');
  private readonly limit = signal(PAGE_SIZE);

  protected readonly supplierOptions = computed<ChoiceOption[]>(() => [
    { key: '', label: 'Todos los proveedores' },
    ...this.suppliers().map((supplier) => ({ key: supplier.id, label: supplier.name })),
  ]);

  protected readonly visible = computed(() => {
    const supplierId = this.supplierId();
    const text = this.query().trim().toLowerCase();
    return this.products().filter((product) => {
      if (supplierId && product.supplierId !== supplierId) return false;
      if (!text) return true;
      return product.name.toLowerCase().includes(text);
    });
  });

  protected readonly shown = computed(() => this.visible().slice(0, this.limit()));
  protected readonly hiddenCount = computed(() => this.visible().length - this.shown().length);

  protected search(value: string): void {
    this.query.set(value);
    this.limit.set(PAGE_SIZE);
  }

  protected chooseSupplier(id: string): void {
    this.supplierId.set(id);
    this.limit.set(PAGE_SIZE);
  }

  protected showMore(): void {
    this.limit.update((current) => current + PAGE_SIZE);
  }

  protected label(product: Product): string {
    return `${product.name} — $${product.price.toFixed(2)}`;
  }

  protected isAdded(id: string): boolean {
    return this.addedIds().includes(id);
  }

  protected pick(id: string): void {
    if (this.isAdded(id)) return;
    this.picked.emit(id);
  }
}
