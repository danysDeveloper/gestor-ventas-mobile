import { signal } from '@angular/core';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { AuthService } from '../core/auth.service.ts';
import { Login } from './login.ts';

function authStub(result: string | null) {
  return {
    ready: signal(true),
    session: signal(null),
    signIn: vi.fn(async () => result),
    signOut: vi.fn(async () => undefined),
  };
}

async function fillAndSubmit(): Promise<void> {
  const user = userEvent.setup();
  await user.type(screen.getByTestId('email'), 'ana@example.com');
  await user.type(screen.getByTestId('password'), 'secreta');
  await user.press(screen.getByRole('button', { name: 'Entrar' }));
}

test('muestra el error de credenciales incorrectas', async () => {
  const auth = authStub('Correo o contraseña incorrectos');
  await render(Login, { providers: [{ provide: AuthService, useValue: auth }] });

  await fillAndSubmit();

  expect(auth.signIn).toHaveBeenCalledWith('ana@example.com', 'secreta');
  expect(screen.getByText('Correo o contraseña incorrectos')).toBeTruthy();
});

test('muestra el error de conexión', async () => {
  const auth = authStub('No se pudo conectar');
  await render(Login, { providers: [{ provide: AuthService, useValue: auth }] });

  await fillAndSubmit();

  expect(screen.getByText('No se pudo conectar')).toBeTruthy();
});
