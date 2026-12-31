import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Pressable, ScrollView, Text, TextInput, View } from '@ng-native/components';
import { CustomersService } from '../core/customers.service.ts';
import type { FollowUpPrefill } from '../core/models/follow-up.model.ts';
import type { CustomerRow } from '../core/models/order.model.ts';
import { FollowUpForm } from '../follow-ups/follow-up-form.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { CustomerForm } from './customer-form.ts';

/** Clientes de solo lectura, con búsqueda por nombre, teléfono o correo. */
@Component({
  selector: 'app-customers',
  imports: [
    CustomerForm,
    EmptyState,
    FollowUpForm,
    LoadingState,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
  ],
  template: `
    @if (creating()) {
      <app-customer-form (saved)="closeForm()" (cancel)="closeForm()" />
    } @else if (followUpFor(); as customer) {
      <app-follow-up-form
        [prefill]="followUpPrefill(customer)"
        (saved)="followUpFor.set(null)"
        (cancel)="followUpFor.set(null)"
      />
    } @else {
    <view class="head">
      <text-input
        testID="customer-search"
        class="input"
        accessibilityLabel="Buscar cliente"
        placeholder="Buscar por nombre, teléfono o correo"
        autoCapitalize="none"
        [value]="query()"
        (changeText)="query.set($event)"
      />
      <pressable
        class="add"
        accessibilityRole="button"
        testID="new-customer"
        (press)="creating.set(true)"
      >
        <text class="add-label">+ Nuevo</text>
      </pressable>
    </view>

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <app-empty-state
        glyph="!"
        title="No se pudieron cargar los clientes"
        [hint]="error() ?? ''"
        actionLabel="Reintentar"
        (action)="load()"
      />
    } @else if (filtered().length === 0) {
      <app-empty-state
        glyph="◎"
        [title]="query().trim() ? 'Ningún cliente coincide' : 'No hay clientes'"
        [hint]="query().trim() ? 'Prueba con otro nombre o teléfono' : 'Pulsa + Nuevo para crear el primero'"
      />
    } @else {
      <scroll-view class="scroll">
        <view class="list">
          @for (customer of filtered(); track customer.id) {
            <view class="row">
              <view class="avatar">
                <text class="avatar-text">{{ initial(customer.name) }}</text>
              </view>
              <view class="row-text">
                <text class="name">{{ customer.name }}</text>
                <text class="meta">{{ detail(customer) }}</text>
              </view>
              <pressable
                class="follow-up"
                accessibilityRole="button"
                [accessibilityLabel]="'Crear seguimiento para ' + customer.name"
                [testID]="'customer-follow-up-' + customer.id"
                (press)="followUpFor.set(customer)"
              >
                <text class="follow-up-label">Seguimiento</text>
              </pressable>
            </view>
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
      padding: 4px 16px 10px;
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
      width: 38px;
      height: 38px;
      border-radius: 19px;
      background-color: #f6e7e2;
    }
    .avatar-text {
      color: #9d3b2d;
      font-size: 15px;
      font-weight: 700;
    }
    .row-text {
      flex: 1;
      gap: 2px;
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
    .follow-up {
      padding: 8px 10px;
      border-radius: 10px;
      background-color: #f6e7e2;
    }
    .follow-up-label {
      color: #9d3b2d;
      font-size: 11px;
      font-weight: 700;
    }
  `,
})
export class Customers implements OnInit {
  private readonly service = inject(CustomersService);

  protected readonly customers = signal<CustomerRow[]>([]);
  protected readonly creating = signal(false);
  protected readonly followUpFor = signal<CustomerRow | null>(null);
  protected readonly query = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const text = this.query().trim().toLowerCase();
    if (!text) return this.customers();
    return this.customers().filter((customer) =>
      [customer.name, customer.phone, customer.email]
        .map((value) => (value ?? '').toLowerCase())
        .some((value) => value.includes(text)),
    );
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    // Primero la copia local: la lista aparece al momento, sin esperar red.
    try {
      const cached = await this.service.cached();
      if (cached.length > 0) {
        this.customers.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.customers.set(await this.service.list());
    } catch {
      if (this.customers().length === 0) {
        this.error.set('Sin conexión y sin copia en el teléfono');
      }
    } finally {
      this.loading.set(false);
    }
  }

  /** Cierra el formulario y recarga la lista con el cliente nuevo. */
  protected closeForm(): void {
    this.creating.set(false);
    void this.load();
  }

  /** Precarga del seguimiento de encargo con los datos del cliente. */
  protected followUpPrefill(customer: CustomerRow): FollowUpPrefill {
    return {
      customerId: customer.id,
      customerName: customer.name,
      phone: customer.phone ?? undefined,
      kind: 'encargo',
    };
  }

  protected initial(name: string): string {
    return name.trim().charAt(0).toUpperCase() || '?';
  }

  protected detail(customer: CustomerRow): string {
    return [customer.phone, customer.email].filter((value) => !!value).join(' · ') || 'Sin contacto';
  }
}
