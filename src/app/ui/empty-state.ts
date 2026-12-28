import { Component, input, output } from '@angular/core';
import { Pressable, Text, View } from '@ng-native/components';

/** Estado vacío o de error, con una acción opcional. */
@Component({
  selector: 'app-empty-state',
  imports: [Pressable, Text, View],
  template: `
    <view class="box">
      <view class="circle">
        <text class="glyph">{{ glyph() }}</text>
      </view>
      <text class="title">{{ title() }}</text>
      @if (hint(); as text) {
        <text class="hint">{{ text }}</text>
      }
      @if (actionLabel(); as label) {
        <pressable class="action" accessibilityRole="button" (press)="action.emit()">
          <text class="action-label">{{ label }}</text>
        </pressable>
      }
    </view>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .box {
      align-items: center;
      gap: 8px;
      padding: 40px 24px;
    }
    .circle {
      align-items: center;
      justify-content: center;
      width: 52px;
      height: 52px;
      margin-bottom: 4px;
      border-radius: 26px;
      background-color: #efe7e0;
    }
    .glyph {
      color: #6b615c;
      font-size: 20px;
      font-weight: 700;
    }
    .title {
      color: #26201c;
      font-size: 16px;
      font-weight: 700;
      text-align: center;
    }
    .hint {
      color: #6b615c;
      font-size: 13px;
      text-align: center;
    }
    .action {
      margin-top: 8px;
      padding: 13px 20px;
      border-radius: 10px;
      background-color: #9d3b2d;
    }
    .action-label {
      color: #ffffff;
      font-size: 14px;
      font-weight: 600;
    }
  `,
})
export class EmptyState {
  readonly glyph = input<string>('·');
  readonly title = input.required<string>();
  readonly hint = input<string | undefined>(undefined);
  readonly actionLabel = input<string | undefined>(undefined);
  readonly action = output<void>();
}
