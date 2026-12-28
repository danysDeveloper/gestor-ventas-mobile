import { Component, input, output } from '@angular/core';
import { Pressable, Text } from '@ng-native/components';

/** Tarjeta de un número del Inicio: etiqueta, valor y pista corta. */
@Component({
  selector: 'app-stat-card',
  imports: [Pressable, Text],
  template: `
    <pressable class="card" accessibilityRole="button" (press)="selected.emit()">
      <text class="label">{{ label() }}</text>
      <text class="value">{{ value() }}</text>
      @if (hint(); as text) {
        <text class="hint">{{ text }}</text>
      }
    </pressable>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .card {
      gap: 6px;
      padding: 16px;
      border-radius: 18px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .label {
      color: #6b615c;
      font-size: 12px;
      font-weight: 600;
    }
    .value {
      color: #26201c;
      font-size: 24px;
      font-weight: 700;
    }
    .hint {
      color: #6b615c;
      font-size: 11px;
    }
  `,
})
export class StatCard {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly hint = input<string | undefined>(undefined);
  readonly selected = output<void>();
}
