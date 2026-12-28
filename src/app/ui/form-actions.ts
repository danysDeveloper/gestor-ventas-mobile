import { Component, input, output } from '@angular/core';
import { Pressable, Text, View } from '@ng-native/components';

/** Botones de un formulario: Cancelar y guardar, con el error encima. */
@Component({
  selector: 'app-form-actions',
  imports: [Pressable, Text, View],
  template: `
    @if (error(); as text) {
      <text class="error" role="alert">{{ text }}</text>
    }
    <view class="row">
      <pressable
        class="cancel"
        accessibilityRole="button"
        [testID]="testID() + '-cancel-bottom'"
        [accessibilityState]="{ disabled: busy() }"
        (press)="cancel.emit()"
      >
        <text class="cancel-label">Cancelar</text>
      </pressable>
      <pressable
        class="save"
        accessibilityRole="button"
        [testID]="testID() + '-save'"
        [accessibilityState]="{ disabled: busy() }"
        (press)="submit.emit()"
      >
        <text class="save-label">{{ busy() ? 'Guardando…' : submitLabel() }}</text>
      </pressable>
    </view>
  `,
  styles: `
    :host {
      display: flex;
      gap: 8px;
      padding-top: 4px;
    }
    .error {
      color: #b3352b;
      font-size: 13px;
      font-weight: 600;
    }
    .row {
      flex-direction: row;
      gap: 10px;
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
export class FormActions {
  readonly submitLabel = input('Crear');
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly testID = input('form');
  readonly submit = output<void>();
  readonly cancel = output<void>();
}
