import { Component, computed, inject, input, output, signal } from '@angular/core';
import { ScrollView, Text, View } from '@ng-native/components';
import { DirectoryService, type DirectoryKind } from '../core/directory.service.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { FormActions } from '../ui/form-actions.ts';
import { FormField } from '../ui/form-field.ts';

/** Alta de proveedor o de canal, según `kind`. */
@Component({
  selector: 'app-directory-form',
  imports: [FormActions, FormField, ScrollView, Text, View],
  template: `
    <scroll-view class="body">
      <view class="inner">
        <text class="title">{{ title() }}</text>

        <app-form-field
          label="Nombre"
          [required]="true"
          testID="directory-name"
          [value]="name()"
          (changed)="name.set($event)"
        />
        @if (kind() === 'suppliers') {
          <app-form-field
            label="Persona de contacto"
            testID="directory-contact"
            placeholder="Opcional"
            [value]="contactName()"
            (changed)="contactName.set($event)"
          />
          <view class="pair">
            <view class="half">
              <app-form-field
                label="Teléfono"
                keyboardType="phone-pad"
                testID="directory-phone"
                placeholder="Opcional"
                [value]="phone()"
                (changed)="phone.set($event)"
              />
            </view>
            <view class="half">
              <app-form-field
                label="Correo"
                keyboardType="email-address"
                testID="directory-email"
                placeholder="Opcional"
                [value]="email()"
                (changed)="email.set($event)"
              />
            </view>
          </view>
        }
        <app-form-field
          label="Notas"
          [multiline]="true"
          testID="directory-notes"
          placeholder="Opcional"
          [value]="notes()"
          (changed)="notes.set($event)"
        />

        <app-form-actions
          testID="directory-form"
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
  `,
})
export class DirectoryForm {
  private readonly directory = inject(DirectoryService);
  private readonly sync = inject(SyncService);

  readonly kind = input.required<DirectoryKind>();
  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly name = signal('');
  protected readonly contactName = signal('');
  protected readonly phone = signal('');
  protected readonly email = signal('');
  protected readonly notes = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly title = computed(() =>
    this.kind() === 'suppliers' ? 'Nuevo proveedor' : 'Nuevo canal',
  );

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
      await this.directory.create(this.kind(), {
        name,
        contactName: this.kind() === 'suppliers' ? this.contactName().trim() || undefined : undefined,
        phone: this.kind() === 'suppliers' ? this.phone().trim() || undefined : undefined,
        email: this.kind() === 'suppliers' ? this.email().trim() || undefined : undefined,
        notes: this.notes().trim() || undefined,
      });
      this.saved.emit();
    } catch {
      this.error.set('No se pudo crear. Revisa los datos y la conexión.');
    } finally {
      this.busy.set(false);
    }
  }
}
