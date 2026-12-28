import { Component, input } from '@angular/core';
import { Text } from '@ng-native/components';

export type PillTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

/** Etiqueta corta de estado. El color nunca va solo: siempre lleva texto. */
@Component({
  selector: 'app-status-pill',
  imports: [Text],
  template: `<text class="pill" [class]="tone()">{{ label() }}</text>`,
  styles: `
    :host {
      flex-direction: row;
    }
    .pill {
      padding: 4px 8px;
      border-radius: 999px;
      background-color: #efe7e0;
      color: #6b615c;
      font-size: 11px;
      font-weight: 700;
    }
    .primary {
      background-color: #f6e7e2;
      color: #9d3b2d;
    }
    .success {
      background-color: #e3efe7;
      color: #2f6f4f;
    }
    .warning {
      background-color: #f7ecda;
      color: #a8681c;
    }
    .danger {
      background-color: #f7e3e0;
      color: #b3352b;
    }
  `,
})
export class StatusPill {
  readonly label = input.required<string>();
  readonly tone = input<PillTone>('neutral');
}
