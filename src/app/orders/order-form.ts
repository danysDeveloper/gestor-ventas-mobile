import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { Pressable, ScrollView, Text, View } from '@ng-native/components';
import { CatalogService } from '../core/catalog.service.ts';
import { calculateLineCommission } from '../core/commission.ts';
import { CustomersService } from '../core/customers.service.ts';
import { roundMoney } from '../core/currency.ts';
import { DirectoryService, type DirectoryEntry } from '../core/directory.service.ts';
import { parseNumber } from '../core/forms.ts';
import type { CustomerRow, OrderItemInput } from '../core/models/order.model.ts';
import type { CommissionType, Product } from '../core/models/product.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { OrdersService } from '../core/orders.service.ts';
import { ChoiceField, type ChoiceOption } from '../ui/choice-field.ts';
import { FormActions } from '../ui/form-actions.ts';
import { FormField } from '../ui/form-field.ts';

/** Valor del selector de cliente para escribir un nombre sin ficha. */
const FREE_CUSTOMER = 'free';

interface DraftItem {
  productId?: string;
  name: string;
  unitPrice: string;
  quantity: string;
  commissionType: CommissionType;
  commissionValue: number;
}

/** Alta de pedido con cliente, canal, notas e ítems. */
@Component({
  selector: 'app-order-form',
  imports: [ChoiceField, FormActions, FormField, Pressable, ScrollView, Text, View],
  template: `
    <scroll-view class="body">
      <view class="inner">
        <text class="title">Nuevo pedido</text>

        <app-choice-field
          label="Cliente"
          testID="order-customer"
          [options]="customerOptions()"
          [selected]="customer()"
          (select)="customer.set($event)"
        />
        @if (isFree()) {
          <view class="pair">
            <view class="half">
              <app-form-field
                label="Nombre del cliente"
                [required]="true"
                testID="order-customer-name"
                [value]="customerName()"
                (changed)="customerName.set($event)"
              />
            </view>
            <view class="half">
              <app-form-field
                label="Teléfono"
                keyboardType="phone-pad"
                testID="order-customer-phone"
                placeholder="Opcional"
                [value]="customerPhone()"
                (changed)="customerPhone.set($event)"
              />
            </view>
          </view>
        }

        <app-choice-field
          label="Canal de venta"
          testID="order-channel"
          [options]="channelOptions()"
          [selected]="channelId()"
          (select)="channelId.set($event)"
        />
        <app-form-field
          label="Notas"
          [multiline]="true"
          testID="order-notes"
          placeholder="Opcional"
          [value]="notes()"
          (changed)="notes.set($event)"
        />

        <text class="section">Ítems del pedido</text>
        @if (items().length === 0) {
          <text class="hint">Agrega al menos un producto.</text>
        }
        @for (item of items(); track $index) {
          <view class="item">
            <view class="item-head">
              <text class="item-name">{{ item.name }}</text>
              <pressable
                class="remove"
                accessibilityRole="button"
                [testID]="'order-item-remove-' + $index"
                (press)="removeItem($index)"
              >
                <text class="remove-label">Quitar</text>
              </pressable>
            </view>
            <view class="pair">
              <view class="half">
                <app-form-field
                  label="Cantidad"
                  keyboardType="number-pad"
                  [value]="item.quantity"
                  (changed)="updateItem($index, { quantity: $event })"
                />
              </view>
              <view class="half">
                <app-form-field
                  label="Precio unit."
                  keyboardType="decimal-pad"
                  [value]="item.unitPrice"
                  (changed)="updateItem($index, { unitPrice: $event })"
                />
              </view>
            </view>
            <text class="item-meta">
              Comisión: {{ money(commission(item)) }} · Línea: {{ money(line(item)) }}
            </text>
          </view>
        }

        <app-choice-field
          label="Agregar producto"
          testID="order-product"
          emptyText="No hay productos: créalos en la pestaña Productos"
          [options]="productOptions()"
          (select)="addProduct($event)"
        />

        <view class="totals">
          <view class="total-row">
            <text class="total-label">Subtotal</text>
            <text class="total-value">{{ money(subtotal()) }}</text>
          </view>
          <view class="total-row">
            <text class="total-label">Comisión total</text>
            <text class="total-value">{{ money(commissionTotal()) }}</text>
          </view>
          <view class="total-row grand">
            <text class="total-label">Total</text>
            <text class="total-value">{{ money(subtotal()) }}</text>
          </view>
        </view>

        <app-form-actions
          testID="order-form"
          submitLabel="Crear pedido"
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
    .section {
      margin-top: 2px;
      color: #26201c;
      font-size: 15px;
      font-weight: 700;
    }
    .hint {
      color: #6b615c;
      font-size: 12px;
    }
    .item {
      gap: 8px;
      padding: 12px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .item-head {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .item-name {
      flex: 1;
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .remove {
      padding: 6px 10px;
      border-radius: 8px;
      background-color: #f6e7e2;
    }
    .remove-label {
      color: #9d3b2d;
      font-size: 12px;
      font-weight: 700;
    }
    .item-meta {
      color: #6b615c;
      font-size: 12px;
    }
    .totals {
      gap: 6px;
      padding: 14px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .total-row {
      flex-direction: row;
      justify-content: space-between;
    }
    .total-label {
      color: #6b615c;
      font-size: 13px;
    }
    .total-value {
      color: #26201c;
      font-size: 14px;
      font-weight: 700;
    }
    .grand {
      padding-top: 6px;
      border-top-width: 1px;
      border-top-color: #efe7e0;
    }
  `,
})
export class OrderForm implements OnInit {
  private readonly orders = inject(OrdersService);
  private readonly catalog = inject(CatalogService);
  private readonly customersService = inject(CustomersService);
  private readonly directory = inject(DirectoryService);
  private readonly sync = inject(SyncService);

  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly customers = signal<CustomerRow[]>([]);
  protected readonly products = signal<Product[]>([]);
  protected readonly channels = signal<DirectoryEntry[]>([]);

  protected readonly customer = signal('');
  protected readonly customerName = signal('');
  protected readonly customerPhone = signal('');
  protected readonly channelId = signal('none');
  protected readonly notes = signal('');
  protected readonly items = signal<DraftItem[]>([]);

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly isFree = computed(() => this.customer() === FREE_CUSTOMER);

  protected readonly customerOptions = computed<ChoiceOption[]>(() => [
    { key: FREE_CUSTOMER, label: 'Otro (nombre libre)' },
    ...this.customers().map((customer) => ({ key: customer.id, label: customer.name })),
  ]);

  protected readonly channelOptions = computed<ChoiceOption[]>(() => [
    { key: 'none', label: 'Sin canal' },
    ...this.channels().map((channel) => ({ key: channel.id, label: channel.name })),
  ]);

  protected readonly productOptions = computed<ChoiceOption[]>(() =>
    this.products().map((product) => ({
      key: product.id,
      label: `${product.name} — $${product.price.toFixed(2)}`,
    })),
  );

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    const [customers, products, channels] = await Promise.allSettled([
      this.customersService.list(),
      this.catalog.list(),
      this.directory.list('channels'),
    ]);
    if (customers.status === 'fulfilled') this.customers.set(customers.value);
    if (products.status === 'fulfilled') this.products.set(products.value);
    if (channels.status === 'fulfilled') this.channels.set(channels.value);
  }

  protected addProduct(id: string): void {
    const product = this.products().find((item) => item.id === id);
    if (!product) return;
    this.items.update((current) => [
      ...current,
      {
        productId: product.id,
        name: product.name,
        unitPrice: String(product.price),
        quantity: '1',
        commissionType: product.commissionType,
        commissionValue: product.commissionValue,
      },
    ]);
    this.error.set(null);
  }

  protected removeItem(index: number): void {
    this.items.update((current) => current.filter((_, i) => i !== index));
  }

  protected updateItem(index: number, patch: Partial<DraftItem>): void {
    this.items.update((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  protected line(item: DraftItem): number {
    return roundMoney((parseNumber(item.unitPrice) ?? 0) * (parseNumber(item.quantity) ?? 0));
  }

  protected commission(item: DraftItem): number {
    return calculateLineCommission(
      { commissionType: item.commissionType, commissionValue: item.commissionValue },
      parseNumber(item.unitPrice) ?? 0,
      parseNumber(item.quantity) ?? 0,
    );
  }

  protected subtotal(): number {
    return roundMoney(this.items().reduce((sum, item) => sum + this.line(item), 0));
  }

  protected commissionTotal(): number {
    return roundMoney(this.items().reduce((sum, item) => sum + this.commission(item), 0));
  }

  protected money(value: number): string {
    return `$${value.toFixed(2)}`;
  }

  private chosenName(): string {
    if (this.isFree()) return this.customerName().trim();
    const id = this.customer();
    return this.customers().find((customer) => customer.id === id)?.name ?? '';
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.error.set(null);

    const customerName = this.chosenName();
    if (!customerName) {
      this.error.set('Elige un cliente o escribe el nombre');
      return;
    }
    if (this.items().length === 0) {
      this.error.set('Agrega al menos un producto');
      return;
    }

    const items: OrderItemInput[] = [];
    for (const item of this.items()) {
      const quantity = parseNumber(item.quantity);
      const unitPrice = parseNumber(item.unitPrice);
      if (quantity === undefined || !Number.isInteger(quantity) || quantity < 1) {
        this.error.set('La cantidad debe ser un número entero de 1 o más');
        return;
      }
      if (unitPrice === undefined || unitPrice < 0) {
        this.error.set('El precio no puede estar vacío ni ser negativo');
        return;
      }
      items.push({
        productId: item.productId,
        productName: item.name,
        unitPrice,
        quantity,
        commissionType: item.commissionType,
        commissionValue: item.commissionValue,
      });
    }

    if (!this.sync.online()) {
      this.error.set('Necesitas conexión para crear');
      return;
    }

    this.busy.set(true);
    try {
      await this.orders.create({
        customerId: this.isFree() ? undefined : this.customer() || undefined,
        customerName,
        customerPhone: this.isFree() ? this.customerPhone().trim() || undefined : undefined,
        channelId: this.channelId() === 'none' ? undefined : this.channelId(),
        notes: this.notes().trim() || undefined,
        items,
      });
      this.saved.emit();
    } catch {
      this.error.set('No se pudo crear el pedido. Revisa los datos y la conexión.');
    } finally {
      this.busy.set(false);
    }
  }
}
