import { Component, OnInit, computed, input, output, signal } from '@angular/core';
import {
  Modal,
  Pressable,
  SafeAreaProvider,
  SafeAreaView,
  ScrollView,
  Text,
  View,
} from '@ng-native/components';
import {
  renderValeTemplate,
  type SupplierVale,
  type ValeFieldValues,
} from '../core/vale.ts';
import { ChoiceField, type ChoiceOption } from '../ui/choice-field.ts';
import { FormField } from '../ui/form-field.ts';

/** Proveedor que puede enviar vales, con su teléfono y sus plantillas. */
export interface ValeSupplierOption {
  id: string;
  name: string;
  phone?: string;
  vales: SupplierVale[];
}

/** Borrador del vale guardado en el formulario del pedido (no se persiste). */
export interface ValeDraft {
  supplierId: string;
  /** Índices de los vales marcados del proveedor con texto no vacío. */
  selected: number[];
  /** Textos editados a mano por índice de vale; el resto se recalcula desde el pedido. */
  texts: Record<number, string>;
}

/**
 * Diálogo del vale: el texto de la plantilla del proveedor ya rellenado con los
 * datos automáticos del pedido en un textarea grande y editable. Si el
 * proveedor tiene varios vales, casillas para elegir cuáles enviar.
 */
@Component({
  selector: 'app-vale-dialog',
  imports: [
    ChoiceField,
    FormField,
    Modal,
    Pressable,
    SafeAreaProvider,
    SafeAreaView,
    ScrollView,
    Text,
    View,
  ],
  template: `
    <modal (requestClose)="closed.emit()">
      <safe-area-provider [reportInsets]="false">
        <safe-area-view class="sheet">
          <view class="head">
            <text class="title">Vale para el proveedor</text>
            <pressable
              class="close"
              accessibilityRole="button"
              testID="vale-close"
              (press)="closed.emit()"
            >
              <text class="close-label">Cerrar</text>
            </pressable>
          </view>

          <scroll-view class="body">
            <view class="body-inner">
              @if (suppliers().length > 1) {
                <app-choice-field
                  label="Proveedor"
                  testID="vale-supplier"
                  [options]="supplierOptions()"
                  [selected]="supplierId()"
                  (select)="changeSupplier($event)"
                />
              }

              @if (supplier(); as s) {
                @if (suppliers().length === 1) {
                  <text class="supplier-name">
                    Proveedor: {{ s.name }}{{ s.phone ? ' · ' + s.phone : '' }}
                  </text>
                }

                @if (!s.phone) {
                  <text class="warning" role="alert">
                    El proveedor no tiene teléfono guardado. Añádelo en Proveedores para poder
                    enviar el vale por WhatsApp.
                  </text>
                } @else if (s.vales.length === 0) {
                  <text class="warning" role="alert">
                    Este proveedor no tiene vales guardados. Añádelos editando el proveedor en
                    Proveedores.
                  </text>
                } @else {
                  <text class="label">Vales a enviar</text>
                  @if (s.vales.length === 1) {
                    <text class="single">Se enviará: {{ s.vales[0].title }}</text>
                  } @else {
                    <view class="options">
                      @for (vale of s.vales; track $index; let i = $index) {
                        <pressable
                          class="option"
                          [class.option-on]="isSelected(i)"
                          accessibilityRole="button"
                          [accessibilityState]="{ selected: isSelected(i) }"
                          [testID]="'vale-option-' + i"
                          (press)="toggleVale(i)"
                        >
                          <text class="mark" [class.mark-on]="isSelected(i)">{{
                            isSelected(i) ? '✓' : ''
                          }}</text>
                          <text class="option-label">{{ vale.title }}</text>
                        </pressable>
                      }
                    </view>
                  }

                  @for (vale of s.vales; track $index; let i = $index) {
                    @if (isSelected(i)) {
                      <app-form-field
                        [label]="vale.title"
                        [multiline]="true"
                        [lines]="14"
                        [testID]="'vale-text-' + i"
                        [value]="textAt(i)"
                        (changed)="setText(i, $event)"
                      />
                    }
                  }
                }

                @if (error(); as message) {
                  <text class="error" role="alert">{{ message }}</text>
                }
              }
            </view>
          </scroll-view>

          <view class="foot">
            <pressable
              class="cancel"
              accessibilityRole="button"
              testID="vale-cancel"
              (press)="closed.emit()"
            >
              <text class="cancel-label">Cancelar</text>
            </pressable>
            <pressable
              class="save"
              accessibilityRole="button"
              testID="vale-save"
              (press)="save()"
            >
              <text class="save-label">Guardar vale</text>
            </pressable>
          </view>
        </safe-area-view>
      </safe-area-provider>
    </modal>
  `,
  styles: `
    .sheet {
      flex: 1;
      background-color: #f4efe9;
    }
    .head {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px;
    }
    .title {
      color: #26201c;
      font-size: 18px;
      font-weight: 700;
    }
    .close {
      padding: 9px 12px;
      border-radius: 10px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .close-label {
      color: #9d3b2d;
      font-size: 14px;
      font-weight: 600;
    }
    .body {
      flex: 1;
    }
    .body-inner {
      gap: 10px;
      padding: 0 16px 16px;
    }
    .supplier-name {
      color: #6b615c;
      font-size: 14px;
      font-weight: 600;
    }
    .warning {
      padding: 10px 12px;
      border-radius: 12px;
      border-width: 1px;
      border-color: #e7ddd4;
      background-color: #fffaf6;
      color: #b3352b;
      font-size: 13px;
      line-height: 19px;
    }
    .label {
      color: #6b615c;
      font-size: 12px;
      font-weight: 700;
    }
    .single {
      color: #26201c;
      font-size: 14px;
    }
    .options {
      gap: 6px;
    }
    .option {
      flex-direction: row;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 12px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .option-on {
      border-color: #9d3b2d;
      background-color: #f6e7e2;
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
    .option-label {
      flex: 1;
      color: #26201c;
      font-size: 14px;
      font-weight: 600;
    }
    .error {
      color: #b3352b;
      font-size: 13px;
      font-weight: 600;
    }
    .foot {
      flex-direction: row;
      gap: 10px;
      padding: 12px 16px 16px;
    }
    .cancel {
      flex: 1;
      align-items: center;
      padding: 13px;
      border-radius: 12px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .cancel-label {
      color: #6b615c;
      font-size: 15px;
      font-weight: 600;
    }
    .save {
      flex: 2;
      align-items: center;
      padding: 13px;
      border-radius: 12px;
      background-color: #9d3b2d;
    }
    .save-label {
      color: #ffffff;
      font-size: 15px;
      font-weight: 700;
    }
  `,
})
export class ValeDialog implements OnInit {
  readonly suppliers = input.required<readonly ValeSupplierOption[]>();
  readonly values = input.required<ValeFieldValues>();
  readonly initial = input<ValeDraft | null>(null);
  readonly saved = output<ValeDraft>();
  readonly closed = output<void>();

  protected readonly supplierId = signal('');
  protected readonly selected = signal<number[]>([]);
  protected readonly texts = signal<Record<number, string>>({});
  protected readonly error = signal<string | null>(null);

  protected readonly supplierOptions = computed<ChoiceOption[]>(() =>
    this.suppliers().map((supplier) => ({ key: supplier.id, label: supplier.name })),
  );

  protected readonly supplier = computed(() =>
    this.suppliers().find((supplier) => supplier.id === this.supplierId()) ?? null,
  );

  ngOnInit(): void {
    const initial = this.initial();
    const options = this.suppliers();
    const keepDraft =
      initial !== null && options.some((supplier) => supplier.id === initial.supplierId);
    const supplierId = keepDraft ? initial!.supplierId : (options[0]?.id ?? '');
    const supplier = options.find((item) => item.id === supplierId);
    this.supplierId.set(supplierId);
    this.texts.set(this.buildTexts(supplier?.vales ?? [], keepDraft ? initial!.texts : {}));
    const vales = supplier?.vales.length ?? 0;
    const selected = keepDraft
      ? initial!.selected.filter((index) => index >= 0 && index < vales)
      : vales === 1
        ? [0]
        : [];
    this.selected.set(selected);
  }

  private renderVale(vale: SupplierVale | undefined): string {
    return vale ? renderValeTemplate(vale.template, this.values()) : '';
  }

  private buildTexts(
    vales: readonly SupplierVale[],
    overrides: Record<number, string>,
  ): Record<number, string> {
    const texts: Record<number, string> = {};
    for (let i = 0; i < vales.length; i++) {
      texts[i] = overrides[i] ?? this.renderVale(vales[i]);
    }
    return texts;
  }

  protected textAt(index: number): string {
    return this.texts()[index] ?? '';
  }

  protected setText(index: number, value: string): void {
    this.texts.update((current) => ({ ...current, [index]: value }));
    this.error.set(null);
  }

  protected isSelected(index: number): boolean {
    return this.selected().includes(index);
  }

  protected toggleVale(index: number): void {
    this.selected.update((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index].sort((a, b) => a - b),
    );
    this.error.set(null);
  }

  protected changeSupplier(id: string): void {
    const supplier = this.suppliers().find((item) => item.id === id);
    this.supplierId.set(id);
    const vales = supplier?.vales ?? [];
    this.selected.set(vales.length === 1 ? [0] : []);
    this.texts.set(this.buildTexts(vales, {}));
    this.error.set(null);
  }

  protected save(): void {
    const supplier = this.supplier();
    if (!supplier) return;
    if (!supplier.phone || supplier.phone.trim() === '') {
      this.error.set(
        'El proveedor no tiene teléfono guardado. Añádelo en Proveedores para poder enviar el vale por WhatsApp.',
      );
      return;
    }
    const selected = this.selected();
    if (selected.length === 0) {
      this.error.set('Selecciona al menos un vale.');
      return;
    }
    const kept: number[] = [];
    const overrides: Record<number, string> = {};
    for (const index of selected) {
      const text = String(this.texts()[index] ?? '').trim();
      if (text === '') continue;
      kept.push(index);
      if (text !== this.renderVale(supplier.vales[index])) overrides[index] = text;
    }
    if (kept.length === 0) {
      this.error.set('El vale está vacío. Escribe el texto del vale para enviarlo.');
      return;
    }
    this.saved.emit({ supplierId: supplier.id, selected: kept, texts: overrides });
  }
}
