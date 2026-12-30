import { Component, input, output } from '@angular/core';
import { Text, TextInput, View, type KeyboardType } from '@ng-native/components';

/** Campo de formulario con etiqueta, como en las apps de gestión. */
@Component({
  selector: 'app-form-field',
  imports: [Text, TextInput, View],
  template: `
    <view class="field">
      <view class="label-row">
        <text class="label">{{ label() }}</text>
        @if (required()) {
          <text class="req">*</text>
        }
      </view>
      <text-input
        class="input"
        [testID]="testID()"
        [accessibilityLabel]="label()"
        [placeholder]="placeholder() ?? ''"
        [keyboardType]="keyboardType()"
        [multiline]="multiline()"
        [numberOfLines]="multiline() ? lines() : undefined"
        autoCapitalize="none"
        [value]="value()"
        (changeText)="changed.emit($event)"
      />
      @if (hint(); as text) {
        <text class="hint">{{ text }}</text>
      }
    </view>
  `,
  styles: `
    :host {
      display: flex;
    }
    .field {
      gap: 5px;
    }
    .label-row {
      flex-direction: row;
      gap: 3px;
    }
    .label {
      color: #6b615c;
      font-size: 12px;
      font-weight: 700;
    }
    .req {
      color: #9d3b2d;
      font-size: 12px;
      font-weight: 700;
    }
    .input {
      padding: 11px 14px;
      border-radius: 12px;
      border-width: 1px;
      border-color: #e7ddd4;
      background-color: #fffaf6;
      color: #26201c;
      font-size: 15px;
    }
    .hint {
      color: #6b615c;
      font-size: 11px;
    }
  `,
})
export class FormField {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly placeholder = input<string | undefined>(undefined);
  readonly keyboardType = input<KeyboardType | undefined>(undefined);
  readonly multiline = input(false);
  /** Filas visibles cuando es multilínea. */
  readonly lines = input(3);
  readonly required = input(false);
  readonly hint = input<string | undefined>(undefined);
  readonly testID = input<string | undefined>(undefined);
  readonly changed = output<string>();
}
