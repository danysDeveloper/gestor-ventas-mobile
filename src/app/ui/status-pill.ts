import { Component, input } from '@angular/core';
import { Text } from '@ng-native/components';

export type PillTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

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
      background-color: #ddf4e1;
      color: #21763c;
    }
    .warning {
      background-color: #f7ecda;
      color: #a8681c;
    }
    .danger {
      background-color: #ffe6e3;
      color: #be2323;
    }
    .info {
      background-color: #deefff;
      color: #1a609e;
    }
  `,
})
export class StatusPill {
  readonly label = input.required<string>();
  readonly tone = input<PillTone>('neutral');
}
