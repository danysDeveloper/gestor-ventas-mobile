import { beforeEach, expect, test } from 'vitest';
import {
  LOCK_MS,
  MAX_FAILURES,
  lockedMessage,
  recordFailure,
  remainingMs,
  resetFailures,
  withTimeout,
} from './login-guard.ts';

beforeEach(async () => {
  await resetFailures();
});

test('cuatro fallos no bloquean el acceso', async () => {
  const now = 1_000_000;
  for (let i = 0; i < MAX_FAILURES - 1; i += 1) {
    expect(await recordFailure(now)).toBe(0);
  }
  expect(await remainingMs(now)).toBe(0);
});

test('el quinto fallo bloquea 20 minutos', async () => {
  const now = 1_000_000;
  for (let i = 0; i < MAX_FAILURES - 1; i += 1) await recordFailure(now);

  const blocked = await recordFailure(now);

  expect(blocked).toBe(LOCK_MS);
  expect(await remainingMs(now)).toBe(LOCK_MS);
  expect(await recordFailure(now + 1000)).toBe(LOCK_MS - 1000);
});

test('el bloqueo vence a los 20 minutos y vuelve a contar desde cero', async () => {
  const now = 1_000_000;
  for (let i = 0; i < MAX_FAILURES; i += 1) await recordFailure(now);

  const later = now + LOCK_MS;
  expect(await remainingMs(later)).toBe(0);
  expect(await recordFailure(later)).toBe(0);
});

test('un acceso correcto borra los fallos', async () => {
  const now = 1_000_000;
  for (let i = 0; i < MAX_FAILURES - 1; i += 1) await recordFailure(now);

  await resetFailures();

  expect(await recordFailure(now)).toBe(0);
});

test('el mensaje dice cuántos minutos faltan', () => {
  expect(lockedMessage(LOCK_MS)).toBe('Demasiados intentos. Espera 20 minutos.');
  expect(lockedMessage(60_000)).toBe('Demasiados intentos. Espera 1 minuto.');
});

test('una petición lenta falla al llegar al límite', async () => {
  const slow = new Promise<string>(() => undefined);

  await expect(withTimeout(slow, 10)).rejects.toThrow('timeout');
});

test('una petición rápida devuelve su valor', async () => {
  expect(await withTimeout(Promise.resolve('ok'), 1000)).toBe('ok');
});
