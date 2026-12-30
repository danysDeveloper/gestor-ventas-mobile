import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { Pressable, ScrollView, Text, View } from '@ng-native/components';
import {
  DirectoryService,
  type DirectoryEntry,
  type DirectoryKind,
} from '../core/directory.service.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import type { SupplierVale } from '../core/vale.ts';
import { FormActions } from '../ui/form-actions.ts';
import { FormField } from '../ui/form-field.ts';

/** Alta o edición de proveedor (con sus vales) o de canal, según `kind`. */
@Component({
  selector: 'app-directory-form',
  imports: [FormActions, FormField, Pressable, ScrollView, Text, View],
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

        @if (kind() === 'suppliers') {
          <text class="section">Vales de WhatsApp</text>
          <text class="hint">
            Cada vale es una plantilla con título y texto. Al crear un pedido se rellenan las
            variables y se envía por WhatsApp al teléfono del proveedor.
          </text>
          @for (vale of vales(); track $index; let i = $index) {
            <view class="vale-card">
              <view class="vale-head">
                <view class="vale-title">
                  <app-form-field
                    label="Título del vale"
                    placeholder="Ej.: Recogida"
                    [testID]="'supplier-vale-title-' + i"
                    [value]="vale.title"
                    (changed)="updateVale(i, { title: $event })"
                  />
                </view>
                <pressable
                  class="remove"
                  accessibilityRole="button"
                  [testID]="'supplier-vale-remove-' + i"
                  (press)="removeVale(i)"
                >
                  <text class="remove-label">Quitar</text>
                </pressable>
              </view>
              <app-form-field
                label="Texto del vale"
                [multiline]="true"
                [lines]="7"
                [testID]="'supplier-vale-template-' + i"
                [value]="vale.template"
                (changed)="updateVale(i, { template: $event })"
              />
            </view>
          }
          <pressable
            class="add-vale"
            accessibilityRole="button"
            testID="supplier-vale-add"
            (press)="addVale()"
          >
            <text class="add-vale-label">+ Agregar vale</text>
          </pressable>
        }

        <app-form-actions
          testID="directory-form"
          [submitLabel]="entry() ? 'Guardar' : 'Crear'"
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
      color: #26201c;
      font-size: 15px;
      font-weight: 700;
    }
    .hint {
      color: #6b615c;
      font-size: 12px;
      line-height: 18px;
    }
    .vale-card {
      gap: 8px;
      padding: 12px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .vale-head {
      flex-direction: row;
      align-items: flex-end;
      gap: 8px;
    }
    .vale-title {
      flex: 1;
    }
    .remove {
      padding: 9px 10px;
      border-radius: 8px;
      background-color: #f6e7e2;
    }
    .remove-label {
      color: #9d3b2d;
      font-size: 12px;
      font-weight: 700;
    }
    .add-vale {
      align-items: center;
      padding: 12px;
      border-radius: 12px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .add-vale-label {
      color: #9d3b2d;
      font-size: 14px;
      font-weight: 700;
    }
  `,
})
export class DirectoryForm implements OnInit {
  private readonly directory = inject(DirectoryService);
  private readonly sync = inject(SyncService);

  readonly kind = input.required<DirectoryKind>();
  /** Proveedor a editar; null o ausente = alta. */
  readonly entry = input<DirectoryEntry | null>(null);
  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly name = signal('');
  protected readonly contactName = signal('');
  protected readonly phone = signal('');
  protected readonly email = signal('');
  protected readonly notes = signal('');
  protected readonly vales = signal<SupplierVale[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly title = computed(() => {
    if (this.kind() === 'suppliers') return this.entry() ? 'Editar proveedor' : 'Nuevo proveedor';
    return 'Nuevo canal';
  });

  ngOnInit(): void {
    const entry = this.entry();
    if (entry) {
      this.name.set(entry.name);
      this.contactName.set(entry.contactName ?? '');
      this.phone.set(entry.phone ?? '');
      this.email.set(entry.email ?? '');
      this.notes.set(entry.notes ?? '');
      this.vales.set((entry.vales ?? []).map((vale) => ({ ...vale })));
    }
  }

  protected addVale(): void {
    this.vales.update((current) => [...current, { title: '', template: '' }]);
  }

  protected removeVale(index: number): void {
    this.vales.update((current) => current.filter((_, i) => i !== index));
  }

  protected updateVale(index: number, patch: Partial<SupplierVale>): void {
    this.vales.update((current) =>
      current.map((vale, i) => (i === index ? { ...vale, ...patch } : vale)),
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
    const isSupplier = this.kind() === 'suppliers';
    const vales = isSupplier
      ? this.vales().map((vale) => ({ title: vale.title.trim(), template: vale.template.trim() }))
      : [];
    if (vales.some((vale) => (vale.title === '') !== (vale.template === ''))) {
      this.error.set('El vale necesita título y texto');
      return;
    }
    if (!this.sync.online()) {
      this.error.set('Necesitas conexión para guardar');
      return;
    }

    const input = {
      name,
      contactName: isSupplier ? this.contactName().trim() || undefined : undefined,
      phone: isSupplier ? this.phone().trim() || undefined : undefined,
      email: isSupplier ? this.email().trim() || undefined : undefined,
      notes: this.notes().trim() || undefined,
      vales: vales.filter((vale) => vale.title !== '' && vale.template !== ''),
    };

    this.busy.set(true);
    try {
      const entry = this.entry();
      if (entry && isSupplier) {
        await this.directory.updateSupplier(entry.id, input);
      } else {
        await this.directory.create(this.kind(), input);
      }
      this.saved.emit();
    } catch {
      this.error.set('No se pudo guardar. Revisa los datos y la conexión.');
    } finally {
      this.busy.set(false);
    }
  }
}
