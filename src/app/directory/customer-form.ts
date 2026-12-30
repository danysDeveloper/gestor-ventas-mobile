import { Component, inject, output, signal } from '@angular/core';
import { ScrollView, Text, View } from '@ng-native/components';
import { CustomersService } from '../core/customers.service.ts';
import type { CustomerRow } from '../core/models/order.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { FormActions } from '../ui/form-actions.ts';
import { FormField } from '../ui/form-field.ts';

/** Alta de cliente con los mismos campos que la web. */
@Component({
  selector: 'app-customer-form',
  imports: [FormActions, FormField, ScrollView, Text, View],
  template: `
    <scroll-view class="body">
      <view class="inner">
        <text class="title">Nuevo cliente</text>

        <app-form-field
          label="Nombre"
          [required]="true"
          testID="customer-name"
          [value]="name()"
          (changed)="name.set($event)"
        />
        <app-form-field
          label="Teléfono"
          keyboardType="phone-pad"
          testID="customer-phone"
          placeholder="Opcional"
          [value]="phone()"
          (changed)="phone.set($event)"
        />
        <app-form-field
          label="Correo"
          keyboardType="email-address"
          testID="customer-email"
          placeholder="Opcional"
          [value]="email()"
          (changed)="email.set($event)"
        />
        <app-form-field
          label="Dirección"
          testID="customer-address"
          placeholder="Opcional"
          [value]="address()"
          (changed)="address.set($event)"
        />
        <app-form-field
          label="Notas"
          [multiline]="true"
          testID="customer-notes"
          placeholder="Opcional"
          [value]="notes()"
          (changed)="notes.set($event)"
        />

        <app-form-actions
          testID="customer-form"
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
  `,
})
export class CustomerForm {
  private readonly customers = inject(CustomersService);
  private readonly sync = inject(SyncService);

  readonly saved = output<CustomerRow>();
  readonly cancel = output<void>();

  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly email = signal('');
  protected readonly address = signal('');
  protected readonly notes = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.error.set(null);

    const name = this.name().trim();
    if (!name) {
      this.error.set('El nombre es obligatorio');
      return;
    }
    if (!this.sync.online()) {
      this.error.set('Necesitas conexión para crear');
      return;
    }

    this.busy.set(true);
    try {
      const created = await this.customers.create({
        name,
        phone: this.phone().trim() || undefined,
        email: this.email().trim() || undefined,
        address: this.address().trim() || undefined,
        notes: this.notes().trim() || undefined,
      });
      this.saved.emit(created);
    } catch {
      this.error.set('No se pudo crear el cliente. Revisa los datos y la conexión.');
    } finally {
      this.busy.set(false);
    }
  }
}
