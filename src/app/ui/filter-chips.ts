import { Component, input, output } from '@angular/core';
import { Pressable, Text, View } from '@ng-native/components';

/** Fila de filtros de una sola opción, como en las apps de inventario. */
@Component({
  selector: 'app-filter-chips',
  imports: [Pressable, Text, View],
  template: `
    <view class="row">
      @for (option of options(); track option.key) {
        <pressable
          class="chip"
          [class.selected]="option.key === selected()"
          accessibilityRole="button"
          [accessibilityState]="{ selected: option.key === selected() }"
          [testID]="'chip-' + option.key"
          (press)="select.emit(option.key)"
        >
          <text class="label" [class.label-selected]="option.key === selected()">
            {{ option.label }}
          </text>
        </pressable>
      }
    </view>
  `,
  styles: `
    :host {
      flex-direction: row;
    }
    .row {
      flex-direction: row;
      flex-wrap: wrap;
      gap: 8px;
      padding: 0 16px 10px;
    }
    .chip {
      padding: 10px 14px;
      border-radius: 999px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .chip.selected {
      background-color: #9d3b2d;
      border-color: #9d3b2d;
    }
    .label {
      color: #6b615c;
      font-size: 13px;
      font-weight: 600;
    }
    .label-selected {
      color: #ffffff;
    }
  `,
})
export class FilterChips {
  readonly options = input.required<readonly { key: string; label: string }[]>();
  readonly selected = input.required<string>();
  readonly select = output<string>();
}
