import { Component, inject, signal } from '@angular/core';
import {
  Pressable,
  SafeAreaProvider,
  SafeAreaView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { AuthService } from '../core/auth.service.ts';

/** Pantalla de acceso con correo y contraseña. */
@Component({
  selector: 'app-login',
  imports: [Pressable, SafeAreaProvider, SafeAreaView, Text, TextInput, View],
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        <view class="card">
          <text class="brand">Gestor de Ventas</text>
          <text class="hint">Entra con tu correo y contraseña.</text>

          <text-input
            testID="email"
            class="input"
            accessibilityLabel="Correo"
            placeholder="Correo"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect="false"
            [value]="email()"
            (changeText)="email.set($event)"
          />
          <text-input
            testID="password"
            class="input"
            accessibilityLabel="Contraseña"
            placeholder="Contraseña"
            secureTextEntry
            [value]="password()"
            (changeText)="password.set($event)"
          />

          @if (message(); as text) {
            <text class="error" role="alert">{{ text }}</text>
          }

          <pressable
            class="button"
            accessibilityRole="button"
            [accessibilityState]="{ disabled: busy() }"
            (press)="submit()"
          >
            <text class="label">{{ busy() ? 'Entrando…' : 'Entrar' }}</text>
          </pressable>
        </view>
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen {
      flex: 1;
      justify-content: center;
      padding: 24px;
      background-color: #f4efe9;
    }
    .card {
      gap: 12px;
      padding: 24px;
      border-radius: 12px;
      background-color: #fffaf6;
    }
    .brand {
      color: #26201c;
      font-size: 26px;
      font-weight: 700;
    }
    .hint {
      margin-bottom: 8px;
      color: #6b615c;
      font-size: 15px;
    }
    .input {
      padding: 12px;
      border-radius: 8px;
      border-width: 1px;
      border-color: #ddd4cc;
      background-color: #ffffff;
      color: #26201c;
      font-size: 16px;
    }
    .error {
      color: #b3352b;
      font-size: 14px;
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
export class Login {
  private readonly auth = inject(AuthService);

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set(null);
    const error = await this.auth.signIn(this.email().trim(), this.password());
    this.message.set(error);
    this.busy.set(false);
  }
}
