import { Component, computed, input, output, signal } from '@angular/core';
import { Pressable, Text, TextInput, View } from '@ng-native/components';

export interface ChoiceOption {
  key: string;
  label: string;
}

/** Más opciones que estas piden buscador. */
const SEARCH_THRESHOLD = 8;
/** Opciones que se muestran sin buscar. */
const VISIBLE_WITHOUT_SEARCH = 8;

/**
 * Elección de una opción entre varias, con chips.
 * Si la lista es larga muestra un buscador y los primeros resultados.
 */
@Component({
  selector: 'app-choice-field',
  imports: [Pressable, Text, TextInput, View],
  template: `
    <view class="field">
      <text class="label">{{ label() }}</text>
      @if (searchable()) {
        <text-input
          class="input"
          [accessibilityLabel]="'Buscar ' + label()"
          [placeholder]="'Buscar ' + label()"
          autoCapitalize="none"
          [value]="query()"
          (changeText)="query.set($event)"
        />
      }
      @if (visible().length === 0) {
        <text class="empty">{{ emptyText() }}</text>
      } @else {
        <view class="chips">
          @for (option of visible(); track option.key) {
            <pressable
              class="chip"
              [class.selected]="option.key === selected()"
              accessibilityRole="button"
              [accessibilityState]="{ selected: option.key === selected() }"
              [testID]="testID() + '-' + option.key"
              (press)="pick(option.key)"
            >
              <text class="chip-label" [class.chip-label-selected]="option.key === selected()">
                {{ option.label }}
              </text>
            </pressable>
          }
        </view>
      }
      @if (hiddenCount() > 0) {
        <text class="hint">Y {{ hiddenCount() }} más: escribe para filtrar</text>
      }
    </view>
  `,
  styles: `
    :host {
      display: flex;
    }
    .field {
      gap: 6px;
    }
    .label {
      color: #6b615c;
      font-size: 12px;
      font-weight: 700;
    }
    .input {
      padding: 10px 14px;
      border-radius: 12px;
      border-width: 1px;
      border-color: #e7ddd4;
      background-color: #fffaf6;
      color: #26201c;
      font-size: 14px;
    }
    .chips {
      flex-direction: row;
      flex-wrap: wrap;
      gap: 6px;
    }
    .chip {
      padding: 9px 13px;
      border-radius: 999px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .chip.selected {
      background-color: #9d3b2d;
      border-color: #9d3b2d;
    }
    .chip-label {
      color: #6b615c;
      font-size: 13px;
      font-weight: 600;
    }
    .chip-label-selected {
      color: #ffffff;
    }
    .hint,
    .empty {
      color: #6b615c;
      font-size: 12px;
    }
  `,
})
export class ChoiceField {
  readonly label = input.required<string>();
  readonly options = input.required<readonly ChoiceOption[]>();
  readonly selected = input<string>('');
  readonly testID = input<string>('choice');
  readonly emptyText = input<string>('No hay opciones');
  readonly select = output<string>();

  protected readonly query = signal('');

  protected readonly searchable = computed(() => this.options().length > SEARCH_THRESHOLD);

  private readonly matches = computed(() => {
    const text = this.query().trim().toLowerCase();
    if (!text) return this.options();
    return this.options().filter((option) => option.label.toLowerCase().includes(text));
  });

  protected readonly visible = computed(() =>
    this.searchable() ? this.matches().slice(0, VISIBLE_WITHOUT_SEARCH) : this.matches(),
  );

  protected readonly hiddenCount = computed(() =>
    Math.max(0, this.matches().length - this.visible().length),
  );

  protected pick(key: string): void {
    this.select.emit(key);
  }
}
