import { Component, inject, output, signal } from '@angular/core';
import { ScrollView, Text, View } from '@ng-native/components';
import { SyncService } from '../core/offline/sync.service.ts';
import { ScammerService } from '../core/scammer.service.ts';
import { FormActions } from '../ui/form-actions.ts';
import { FormField } from '../ui/form-field.ts';

/** Alta de reporte de estafador: nombre y al menos un teléfono. */
@Component({
  selector: 'app-scammer-form',
  imports: [FormActions, FormField, ScrollView, Text, View],
  template: `
    <scroll-view class="body">
      <view class="inner">
        <text class="title">Nuevo reporte</text>

        <app-form-field
          label="Nombre"
          [required]="true"
          testID="scammer-name"
          [value]="name()"
          (changed)="name.set($event)"
        />
        <app-form-field
          label="Teléfonos"
          [required]="true"
          keyboardType="phone-pad"
          testID="scammer-phones"
          hint="Separa varios teléfonos con una coma"
          placeholder="55512345, +5355512345"
          [value]="phones()"
          (changed)="phones.set($event)"
        />
        <app-form-field
          label="Dirección"
          testID="scammer-address"
          placeholder="Opcional"
          [value]="address()"
          (changed)="address.set($event)"
        />
        <app-form-field
          label="Detalles"
          [multiline]="true"
          testID="scammer-details"
          placeholder="Qué pasó"
          [value]="details()"
          (changed)="details.set($event)"
        />
        <app-form-field
          label="Reportado por"
          testID="scammer-reported-by"
          placeholder="Opcional"
          [value]="reportedBy()"
          (changed)="reportedBy.set($event)"
        />

        <app-form-actions
          testID="scammer-form"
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
export class ScammerForm {
  private readonly scammers = inject(ScammerService);
  private readonly sync = inject(SyncService);

  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly name = signal('');
  protected readonly phones = signal('');
  protected readonly address = signal('');
  protected readonly details = signal('');
  protected readonly reportedBy = signal('');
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
    const phones = this.phones()
      .split(',')
      .map((phone) => phone.trim())
      .filter((phone) => phone.length > 0);
    if (phones.length === 0) {
      this.error.set('Escribe al menos un teléfono');
      return;
    }
    if (!this.sync.online()) {
      this.error.set('Necesitas conexión para crear');
      return;
    }

    this.busy.set(true);
    try {
      await this.scammers.create({
        name,
        phones,
        address: this.address().trim() || undefined,
        details: this.details().trim() || undefined,
        reportedBy: this.reportedBy().trim() || undefined,
      });
      this.saved.emit();
    } catch {
      this.error.set('No se pudo crear el reporte. Revisa los datos y la conexión.');
    } finally {
      this.busy.set(false);
    }
  }
}
