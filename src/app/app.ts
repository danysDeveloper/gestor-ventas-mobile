import { Component, inject } from '@angular/core';
import { Pressable, SafeAreaProvider, SafeAreaView, Text, View } from '@ng-native/components';
import { StatusBar } from '@ng-native/device';
import { Login } from './auth/login.ts';
import { AuthService } from './core/auth.service.ts';

/**
 * Raíz de la app: espera la sesión guardada y muestra el acceso o la
 * pantalla con la sesión abierta.
 */
@Component({
  selector: 'app-root',
  imports: [Login, Pressable, SafeAreaProvider, SafeAreaView, Text, View],
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        @if (!auth.ready()) {
          <view class="body">
            <text class="hint">Cargando…</text>
          </view>
        } @else if (auth.session(); as session) {
          <view class="body">
            <text class="title">Gestor de Ventas</text>
            <text class="hint">{{ session.user.email }}</text>
            <pressable class="button" accessibilityRole="button" (press)="signOut()">
              <text class="label">Salir</text>
            </pressable>
          </view>
        } @else {
          <app-login />
        }
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen {
      flex: 1;
      background-color: #f4efe9;
    }
    .body {
      flex: 1;
      justify-content: center;
      gap: 12px;
      padding: 24px;
    }
    .title {
      color: #26201c;
      font-size: 26px;
      font-weight: 700;
    }
    .hint {
      color: #6b615c;
      font-size: 15px;
    }
    .button {
      align-items: center;
      margin-top: 8px;
      padding: 14px;
      border-radius: 10px;
      background-color: #9d3b2d;
    }
    .label {
      color: #ffffff;
      font-size: 16px;
      font-weight: 600;
    }
  `,
})
export class App {
  protected readonly auth = inject(AuthService);

  constructor() {
    inject(StatusBar).set({ style: 'auto' });
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
  }
}
