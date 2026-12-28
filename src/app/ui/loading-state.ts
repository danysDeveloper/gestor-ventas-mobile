import { Component } from '@angular/core';
import { ActivityIndicator, Text, View } from '@ng-native/components';

/** Carga en curso: rueda centrada en el espacio libre, con una etiqueta corta. */
@Component({
  selector: 'app-loading-state',
  imports: [ActivityIndicator, Text, View],
  template: `
    <view class="box">
      <view class="ring">
        <activity-indicator size="large" color="#9d3b2d" />
      </view>
      <text class="label">Cargando…</text>
    </view>
  `,
  styles: `
    :host {
      flex: 1;
      min-height: 220px;
    }
    .box {
      flex: 1;
      min-height: 220px;
      align-items: center;
      justify-content: center;
      gap: 14px;
      padding: 40px 24px;
    }
    .ring {
      align-items: center;
      justify-content: center;
      width: 72px;
      height: 72px;
      border-radius: 36px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .label {
      color: #6b615c;
      font-size: 14px;
      font-weight: 600;
    }
  `,
})
export class LoadingState {}
