import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import {
  Modal,
  Pressable,
  SafeAreaProvider,
  SafeAreaView,
  ScrollView,
  Text,
  View,
} from '@ng-native/components';
import { DeepLinks, Dialogs } from '@ng-native/device';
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
import {
  buildValesWhatsappUrl,
  formatValeMoney,
  renderValeTemplate,
  type ValeFieldValues,
} from '../core/vale.ts';
import { CustomerForm } from '../directory/customer-form.ts';
import { ChoiceField, type ChoiceOption } from '../ui/choice-field.ts';
import { FormActions } from '../ui/form-actions.ts';
import { FormField } from '../ui/form-field.ts';
import { ProductPicker, type PickerSupplier } from './product-picker.ts';
import { ValeDialog, type ValeDraft, type ValeSupplierOption } from './vale-dialog.ts';

/** Valor del selector de cliente para escribir un nombre sin ficha. */
const FREE_CUSTOMER = 'free';
/** Valor del selector de cliente para crear una ficha en el momento. */
const NEW_CUSTOMER = 'new-customer';

interface DraftItem {
  productId?: string;
  name: string;
  unitPrice: string;
  quantity: string;
  commissionType: CommissionType;
  commissionValue: number;
}

/**
 * Alta de pedido con cliente, canal, notas e ítems. Selector múltiple de
 * productos inline con filtro por proveedor. Botón «Cargar vale» que abre el
 * vale del proveedor en un textarea editable; al crear el pedido se abre
 * WhatsApp con el texto.
 */
@Component({
  selector: 'app-order-form',
  imports: [
    ChoiceField,
    CustomerForm,
    FormActions,
    FormField,
    Modal,
    Pressable,
    ProductPicker,
    SafeAreaProvider,
    SafeAreaView,
    ScrollView,
    Text,
    ValeDialog,
    View,
  ],
  template: `
    <view class="screen">
      <scroll-view class="body">
        <view class="inner">
          <text class="title">Nuevo pedido</text>

          <view class="field">
            <text class="field-label">Cliente</text>
            <pressable
              class="select"
              accessibilityRole="button"
              testID="order-customer"
              (press)="pickCustomer()"
            >
              <text class="select-value" [class.placeholder]="!customerLabel()">{{
                customerLabel() || 'Elegir cliente'
              }}</text>
              <text class="chevron">▾</text>
            </pressable>
          </view>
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

          <app-product-picker
            [products]="products()"
            [suppliers]="supplierChoices()"
            [addedIds]="addedIds()"
            (picked)="addProduct($event)"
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

          <view class="vale-section">
            <pressable
              class="vale-button"
              [class.vale-button-off]="supplierOptions().length === 0"
              accessibilityRole="button"
              [accessibilityState]="{ disabled: supplierOptions().length === 0 }"
              testID="order-vale-open"
              (press)="openVale()"
            >
              <text class="vale-button-label">Cargar vale</text>
            </pressable>
            @if (supplierOptions().length === 0) {
              <text class="hint">Elige primero un producto con proveedor para cargar su vale.</text>
            }
            @if (savedValeSummary(); as sv) {
              <view class="vale-ready">
                <text class="vale-ready-text">
                  Vale listo para {{ sv.phone }}: {{ sv.titles.join(', ') }}. Se abrirá WhatsApp al
                  crear el pedido.
                </text>
                <pressable
                  class="vale-clear"
                  accessibilityRole="button"
                  testID="order-vale-clear"
                  (press)="clearVale()"
                >
                  <text class="vale-clear-label">Quitar</text>
                </pressable>
              </view>
            }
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

      @if (customerFormOpen()) {
        <modal (requestClose)="customerFormOpen.set(false)">
          <safe-area-provider [reportInsets]="false">
            <safe-area-view class="sheet">
              <app-customer-form
                (saved)="onCustomerCreated($event)"
                (cancel)="customerFormOpen.set(false)"
              />
            </safe-area-view>
          </safe-area-provider>
        </modal>
      }

      @if (valeOpen()) {
        <app-vale-dialog
          [suppliers]="supplierOptions()"
          [values]="valeValues()"
          [initial]="valeDraft()"
          (saved)="onValeSaved($event)"
          (closed)="valeOpen.set(false)"
        />
      }
    </view>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen {
      flex: 1;
    }
    .sheet {
      flex: 1;
      background-color: #f4efe9;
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
    .field {
      gap: 5px;
    }
    .field-label {
      color: #6b615c;
      font-size: 12px;
      font-weight: 700;
    }
    .select {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 11px 14px;
      border-radius: 12px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .select-value {
      flex: 1;
      color: #26201c;
      font-size: 15px;
    }
    .placeholder {
      color: #8a8079;
    }
    .chevron {
      color: #6b615c;
      font-size: 14px;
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
    .vale-section {
      gap: 8px;
    }
    .vale-button {
      align-items: center;
      padding: 12px;
      border-radius: 12px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .vale-button-off {
      opacity: 0.5;
    }
    .vale-button-label {
      color: #9d3b2d;
      font-size: 14px;
      font-weight: 700;
    }
    .vale-ready {
      gap: 8px;
      padding: 10px 12px;
      border-radius: 12px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .vale-ready-text {
      color: #26201c;
      font-size: 13px;
      line-height: 19px;
    }
    .vale-clear {
      align-self: flex-start;
      padding: 6px 10px;
      border-radius: 8px;
      background-color: #f6e7e2;
    }
    .vale-clear-label {
      color: #9d3b2d;
      font-size: 12px;
      font-weight: 700;
    }
  `,
})
export class OrderForm implements OnInit {
  private readonly orders = inject(OrdersService);
  private readonly catalog = inject(CatalogService);
  private readonly customersService = inject(CustomersService);
  private readonly directory = inject(DirectoryService);
  private readonly sync = inject(SyncService);
  private readonly dialogs = inject(Dialogs);
  private readonly links = inject(DeepLinks);

  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly customers = signal<CustomerRow[]>([]);
  protected readonly products = signal<Product[]>([]);
  protected readonly channels = signal<DirectoryEntry[]>([]);
  protected readonly suppliers = signal<DirectoryEntry[]>([]);

  protected readonly customer = signal('');
  protected readonly customerName = signal('');
  protected readonly customerPhone = signal('');
  protected readonly channelId = signal('none');
  protected readonly notes = signal('');
  protected readonly items = signal<DraftItem[]>([]);

  protected readonly customerFormOpen = signal(false);
  protected readonly valeOpen = signal(false);
  protected readonly valeDraft = signal<ValeDraft | null>(null);

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly isFree = computed(() => this.customer() === FREE_CUSTOMER);

  protected readonly customerLabel = computed(() => {
    if (this.isFree()) return this.customerName().trim();
    const id = this.customer();
    if (!id) return '';
    return this.customers().find((customer) => customer.id === id)?.name ?? '';
  });

  protected readonly channelOptions = computed<ChoiceOption[]>(() => [
    { key: 'none', label: 'Sin canal' },
    ...this.channels().map((channel) => ({ key: channel.id, label: channel.name })),
  ]);

  /** Productos ya agregados al pedido. */
  protected readonly addedIds = computed(() =>
    this.items()
      .map((item) => item.productId)
      .filter((id): id is string => !!id),
  );

  /** Proveedores con al menos un producto en el catálogo, para el filtro. */
  protected readonly supplierChoices = computed<PickerSupplier[]>(() => {
    const ids = new Set(
      this.products()
        .map((product) => product.supplierId)
        .filter((id): id is string => !!id),
    );
    return this.suppliers()
      .filter((supplier) => ids.has(supplier.id))
      .map((supplier) => ({ id: supplier.id, name: supplier.name }));
  });

  /** Proveedores de los productos de los ítems actuales, con sus vales. */
  protected readonly supplierOptions = computed<ValeSupplierOption[]>(() => {
    const ids = new Set<string>();
    for (const item of this.items()) {
      const product = this.products().find((p) => p.id === item.productId);
      if (product?.supplierId) ids.add(product.supplierId);
    }
    return this.suppliers()
      .filter((supplier) => ids.has(supplier.id))
      .map((supplier) => ({
        id: supplier.id,
        name: supplier.name,
        phone: supplier.phone,
        vales: supplier.vales ?? [],
      }));
  });

  /** Valores automáticos del vale a partir del estado actual del pedido. */
  protected readonly valeValues = computed<ValeFieldValues>(() => {
    const free = this.isFree();
    const selectedCustomer = this.customers().find((customer) => customer.id === this.customer());
    const lines = this.items().map((item) => {
      const product = item.productId
        ? this.products().find((p) => p.id === item.productId)
        : undefined;
      const quantity = parseNumber(item.quantity) ?? 0;
      return {
        productName: item.name.trim(),
        quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 0,
        supplierCost: product?.supplierCost,
      };
    });

    const namedLines = lines.filter((line) => line.productName !== '');
    const productText = namedLines
      .map((line) => (line.quantity > 1 ? `${line.productName} x${line.quantity}` : line.productName))
      .join(', ');
    const costedLines = lines.filter(
      (line) => line.supplierCost !== undefined && line.quantity > 0,
    );
    const supplierCostTotal = costedLines.reduce(
      (sum, line) => sum + (line.supplierCost ?? 0) * line.quantity,
      0,
    );
    const hasLines = namedLines.length > 0;

    return {
      gestor_nombre: '',
      gestor_telefono: '',
      cliente_nombre: free
        ? this.customerName().trim()
        : (selectedCustomer?.name ?? ''),
      cliente_ci: '',
      cliente_telefono: free
        ? this.customerPhone().trim()
        : (selectedCustomer?.phone ?? ''),
      cliente_direccion: '',
      cliente_referencia: '',
      producto: productText,
      garantia: '',
      precio_proveedor: costedLines.length > 0 ? formatValeMoney(supplierCostTotal) : '',
      precio_gestor: hasLines ? formatValeMoney(this.subtotal()) : '',
      tipo_pago: 'USD',
      vuelto: '',
      hora: '',
      mensajeria: '',
      comision: hasLines ? formatValeMoney(this.commissionTotal()) : '',
      total: hasLines ? formatValeMoney(this.subtotal()) : '',
    };
  });

  /** Resumen del vale guardado para el formulario; null si no aplica. */
  protected readonly savedValeSummary = computed<{ phone: string; titles: string[] } | null>(
    () => {
      const draft = this.valeDraft();
      if (!draft) return null;
      const supplier = this.supplierOptions().find((item) => item.id === draft.supplierId);
      if (!supplier?.phone) return null;
      const titles = draft.selected
        .map((index) => supplier.vales[index]?.title)
        .filter((title): title is string => !!title);
      if (titles.length === 0) return null;
      return { phone: supplier.phone, titles };
    },
  );

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    // Primero la copia local: el selector aparece al momento, sin esperar red.
    const [cachedCustomers, cachedProducts] = await Promise.all([
      this.customersService.cached().catch(() => [] as CustomerRow[]),
      this.catalog.cached().catch(() => [] as Product[]),
    ]);
    if (cachedCustomers.length > 0) this.customers.set(cachedCustomers);
    if (cachedProducts.length > 0) this.products.set(cachedProducts);

    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    const [customers, products, channels, suppliers] = await Promise.allSettled([
      this.customersService.list(),
      this.catalog.list(),
      this.directory.list('channels'),
      this.directory.list('suppliers'),
    ]);
    if (customers.status === 'fulfilled') this.customers.set(customers.value);
    if (products.status === 'fulfilled') this.products.set(products.value);
    if (channels.status === 'fulfilled') this.channels.set(channels.value);
    if (suppliers.status === 'fulfilled') this.suppliers.set(suppliers.value);
  }

  /** Abre el selector de clientes con la opción de crear uno. */
  protected async pickCustomer(): Promise<void> {
    const options: ChoiceOption[] = [
      ...this.customers().map((customer) => ({ key: customer.id, label: customer.name })),
      { key: FREE_CUSTOMER, label: 'Otro (nombre libre)' },
      { key: NEW_CUSTOMER, label: 'Crear cliente' },
    ];
    const index = await this.dialogs.choose('Cliente', [
      ...options.map((option) => ({ label: option.label })),
      { label: 'Cancelar', style: 'cancel' as const },
    ]);
    if (index === null) return;

    const option = options[index];
    if (!option) return;
    if (option.key === NEW_CUSTOMER) {
      this.customerFormOpen.set(true);
      return;
    }
    this.customer.set(option.key);
    this.error.set(null);
  }

  protected onCustomerCreated(customer: CustomerRow): void {
    this.customers.update((current) =>
      [...current.filter((item) => item.id !== customer.id), customer].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    );
    this.customer.set(customer.id);
    this.customerFormOpen.set(false);
    this.error.set(null);
  }

  /** Agrega un producto elegido en el selector inline si no está ya. */
  protected addProduct(id: string): void {
    const current = this.items();
    if (current.some((item) => item.productId === id)) return;
    const product = this.products().find((item) => item.id === id);
    if (!product) return;
    this.items.set([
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

  protected openVale(): void {
    if (this.supplierOptions().length === 0) return;
    this.valeOpen.set(true);
  }

  protected onValeSaved(draft: ValeDraft): void {
    this.valeDraft.set(draft);
    this.valeOpen.set(false);
  }

  protected clearVale(): void {
    this.valeDraft.set(null);
  }

  /** URL de WhatsApp con los vales del borrador; null si no hay nada que enviar. */
  private valeUrl(): string | null {
    const draft = this.valeDraft();
    if (!draft) return null;
    const supplier = this.supplierOptions().find((item) => item.id === draft.supplierId);
    if (!supplier?.phone) return null;
    const values = this.valeValues();
    const messages = draft.selected
      .map((index) => {
        const template = supplier.vales[index]?.template;
        return (
          draft.texts[index] ?? (template !== undefined ? renderValeTemplate(template, values) : '')
        ).trim();
      })
      .filter((text) => text !== '');
    return buildValesWhatsappUrl(supplier.phone, messages);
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
      const url = this.valeUrl();
      if (url) this.links.open(url);
      this.saved.emit();
    } catch {
      this.error.set('No se pudo crear el pedido. Revisa los datos y la conexión.');
    } finally {
      this.busy.set(false);
    }
  }
}
