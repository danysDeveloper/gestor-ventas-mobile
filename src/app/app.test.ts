import { signal } from '@angular/core';
import { render, screen } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { App } from './app.ts';
import { AuthService } from './core/auth.service.ts';

function authStub() {
  return {
    ready: signal(true),
    session: signal(null),
    signIn: vi.fn(async () => null),
    signOut: vi.fn(async () => undefined),
  };
}

test('sin sesión muestra la pantalla de acceso', async () => {
  await render(App, { providers: [{ provide: AuthService, useValue: authStub() }] });

  expect(screen.getByText('Gestor de Ventas')).toBeTruthy();
  expect(screen.getByText('Entrar')).toBeTruthy();
});
