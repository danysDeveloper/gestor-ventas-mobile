import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { Pressable, ScrollView, Text, View } from '@ng-native/components';
import { CatalogService } from '../core/catalog.service.ts';
import { DirectoryService, type DirectoryEntry } from '../core/directory.service.ts';
import { parseNumber } from '../core/forms.ts';
import type { CommissionType, ProductStatus } from '../core/models/product.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { ChoiceField, type ChoiceOption } from '../ui/choice-field.ts';
import { FormActions } from '../ui/form-actions.ts';
import { FormField } from '../ui/form-field.ts';

const STATUS_OPTIONS: readonly ChoiceOption[] = [
  { key: 'draft', label: 'Borrador' },
  { key: 'published', label: 'Publicado' },
  { key: 'paused', label: 'Pausado' },
];

const COMMISSION_OPTIONS: readonly ChoiceOption[] = [
  { key: 'percent', label: 'Porcentaje' },
  { key: 'fixed', label: 'Monto fijo' },
];

/** Alta de producto: los mismos campos que la web, sin fotos ni SKU. */
@Component({
  selector: 'app-product-form',
  imports: [ChoiceField, FormActions, FormField, Pressable, ScrollView, Text, View],
  template: `
    <scroll-view class="body">
      <view class="inner">
        <text class="title">Nuevo producto</text>

        <app-form-field
          label="Nombre"
          [required]="true"
          testID="product-name"
          placeholder="Camiseta blanca"
          [value]="name()"
          (changed)="name.set($event)"
        />
        <app-form-field
          label="Descripción"
          [multiline]="true"
          testID="product-description"
          placeholder="Opcional"
          [value]="description()"
          (changed)="description.set($event)"
        />
        <app-form-field
          label="Precio público"
          [required]="true"
          keyboardType="decimal-pad"
          testID="product-price"
          placeholder="0.00"
          [value]="price()"
          (changed)="price.set($event)"
        />
        <view class="pair">
          <view class="half">
            <app-form-field
              label="Stock"
              keyboardType="number-pad"
              testID="product-stock"
              placeholder="Opcional"
              [value]="stock()"
              (changed)="stock.set($event)"
            />
          </view>
          <view class="half">
            <app-form-field
              label="Costo proveedor"
              keyboardType="decimal-pad"
              testID="product-cost"
              placeholder="Opcional"
              [value]="supplierCost()"
              (changed)="supplierCost.set($event)"
            />
          </view>
        </view>

        <app-choice-field
          label="Tipo de comisión"
          testID="product-commission-type"
          [options]="commissionOptions"
          [selected]="commissionType()"
          (select)="pickCommissionType($event)"
        />
        <app-form-field
          label="Valor de comisión"
          [required]="true"
          keyboardType="decimal-pad"
          testID="product-commission-value"
          [hint]="commissionType() === 'percent' ? 'Porcentaje del precio' : 'Monto por unidad'"
          [placeholder]="commissionType() === 'percent' ? '10' : '0.00'"
          [value]="commissionValue()"
          (changed)="commissionValue.set($event)"
        />

        <app-choice-field
          label="Estado"
          testID="product-status"
          [options]="statusOptions"
          [selected]="status()"
          (select)="pickStatus($event)"
        />
        <app-choice-field
          label="Proveedor"
          testID="product-supplier"
          [options]="supplierOptions()"
          [selected]="supplierId()"
          (select)="supplierId.set($event)"
        />

        <view class="channels">
          <text class="channels-label">Canales de venta</text>
          @if (channels().length === 0) {
            <text class="channels-empty">No hay canales. Créalos en Más › Canales.</text>
          } @else {
            <view class="channels-row">
              @for (channel of channels(); track channel.id) {
                <pressable
                  class="chip"
                  [class.chip-selected]="isChannel(channel.id)"
                  accessibilityRole="button"
                  [accessibilityState]="{ selected: isChannel(channel.id) }"
                  [testID]="'product-channel-' + channel.id"
                  (press)="toggleChannel(channel.id)"
                >
                  <text class="chip-label" [class.chip-label-selected]="isChannel(channel.id)">
                    {{ channel.name }}
                  </text>
                </pressable>
              }
            </view>
          }
        </view>

        <text class="hint">El SKU se genera solo. Las fotos se agregan en la web.</text>

        <app-form-actions
          testID="product-form"
          [busy]="busy()"
          [error]="error()"
          (cancel)="cancel.emit()"
          (submit)="save()"
        />
      </view>
    </scroll-view>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .body {
      flex: 1;
    }
    .inner {
      gap: 12px;
      padding: 4px 16px 28px;
    }
    .title {
      color: #26201c;
      font-size: 20px;
      font-weight: 700;
    }
    .pair {
      flex-direction: row;
      gap: 10px;
    }
    .half {
      flex: 1;
    }
    .channels {
      gap: 6px;
    }
    .channels-label {
      color: #6b615c;
      font-size: 12px;
      font-weight: 700;
    }
    .channels-row {
      flex-direction: row;
      flex-wrap: wrap;
      gap: 6px;
    }
    .channels-empty,
    .hint {
      color: #6b615c;
      font-size: 12px;
    }
    .chip {
      padding: 9px 13px;
      border-radius: 999px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .chip-selected {
      background-color: #9d3b2d;
      border-color: #9d3b2d;
    }
    .chip-label {
      color: #6b615c;
      font-size: 13px;
      font-weight: 600;
    }
    .chip-label-selected {
      color: #ffffff;
    }
  `,
})
export class ProductForm implements OnInit {
  private readonly catalog = inject(CatalogService);
  private readonly directory = inject(DirectoryService);
  private readonly sync = inject(SyncService);

  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly commissionOptions = COMMISSION_OPTIONS;

  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly price = signal('');
  protected readonly stock = signal('');
  protected readonly supplierCost = signal('');
  protected readonly commissionType = signal<CommissionType>('percent');
  protected readonly commissionValue = signal('');
  protected readonly status = signal<ProductStatus>('draft');
  protected readonly supplierId = signal('none');

  protected readonly suppliers = signal<DirectoryEntry[]>([]);
  protected readonly channels = signal<DirectoryEntry[]>([]);
  protected readonly selectedChannels = signal<readonly string[]>([]);

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly supplierOptions = computed<ChoiceOption[]>(() => [
    { key: 'none', label: 'Sin proveedor' },
    ...this.suppliers().map((supplier) => ({ key: supplier.id, label: supplier.name })),
  ]);

  ngOnInit(): void {
    void this.loadMeta();
  }

  private async loadMeta(): Promise<void> {
    const [suppliers, channels] = await Promise.allSettled([
      this.directory.list('suppliers'),
      this.directory.list('channels'),
    ]);
    if (suppliers.status === 'fulfilled') this.suppliers.set(suppliers.value);
    if (channels.status === 'fulfilled') this.channels.set(channels.value);
  }

  protected pickCommissionType(key: string): void {
    this.commissionType.set(key === 'fixed' ? 'fixed' : 'percent');
  }

  protected pickStatus(key: string): void {
    this.status.set(key === 'published' || key === 'paused' ? key : 'draft');
  }

  protected isChannel(id: string): boolean {
    return this.selectedChannels().includes(id);
  }

  protected toggleChannel(id: string): void {
    this.selectedChannels.update((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.error.set(null);

    const name = this.name().trim();
    if (!name) {
      this.error.set('El nombre es obligatorio');
      return;
    }

    const price = parseNumber(this.price());
    if (price === undefined || price < 0) {
      this.error.set('El precio es obligatorio y no puede ser negativo');
      return;
    }

    const commissionValue = parseNumber(this.commissionValue());
    if (commissionValue === undefined || commissionValue < 0) {
      this.error.set('La comisión es obligatoria y no puede ser negativa');
      return;
    }
    if (this.commissionType() === 'percent' && commissionValue > 100) {
      this.error.set('La comisión no puede pasar de 100%');
      return;
    }

    const stock = parseNumber(this.stock());
    if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) {
      this.error.set('El stock debe ser un número entero mayor o igual que cero');
      return;
    }

    const supplierCost = parseNumber(this.supplierCost());
    if (supplierCost !== undefined && supplierCost < 0) {
      this.error.set('El costo no puede ser negativo');
      return;
    }

    if (!this.sync.online()) {
      this.error.set('Necesitas conexión para crear');
      return;
    }

    this.busy.set(true);
    try {
      await this.catalog.create({
        name,
        description: this.description().trim() || undefined,
        price,
        supplierId: this.supplierId() === 'none' ? undefined : this.supplierId(),
        supplierCost,
        commissionType: this.commissionType(),
        commissionValue,
        stock,
        status: this.status(),
        channelIds: [...this.selectedChannels()],
      });
      this.saved.emit();
    } catch {
      this.error.set('No se pudo crear el producto. Revisa los datos y la conexión.');
    } finally {
      this.busy.set(false);
    }
  }
}
