import AsyncStorage from '@react-native-async-storage/async-storage';

/** Fallos seguidos de contraseña que bloquean el acceso. */
export const MAX_FAILURES = 5;
/** Duración del bloqueo después del último fallo: 20 minutos. */
export const LOCK_MS = 20 * 60 * 1000;
/** Tiempo máximo que se espera la respuesta de Supabase al entrar. */
export const SIGN_IN_TIMEOUT_MS = 15_000;

const KEY = 'login-failures';

type Stored = { failures: number; lockedUntil: number };

/** Lee el estado guardado. Si el bloqueo ya venció, lo borra. */
async function read(now: number): Promise<Stored> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return { failures: 0, lockedUntil: 0 };
  let parsed: Partial<Stored>;
  try {
    parsed = JSON.parse(raw) as Partial<Stored>;
  } catch {
    return { failures: 0, lockedUntil: 0 };
  }
  const failures = Number(parsed.failures) || 0;
  const lockedUntil = Number(parsed.lockedUntil) || 0;
  if (lockedUntil > 0 && lockedUntil <= now) {
    await AsyncStorage.removeItem(KEY);
    return { failures: 0, lockedUntil: 0 };
  }
  return { failures, lockedUntil };
}

/** Cuánto falta para poder volver a intentarlo. `0` si no hay bloqueo. */
export async function remainingMs(now = Date.now()): Promise<number> {
  const state = await read(now);
  return Math.max(0, state.lockedUntil - now);
}

/**
 * Anota un fallo de contraseña.
 * Devuelve los milisegundos de bloqueo que quedan, o `0` si puede seguir intentando.
 */
export async function recordFailure(now = Date.now()): Promise<number> {
  const state = await read(now);
  if (state.lockedUntil > now) return state.lockedUntil - now;

  const failures = state.failures + 1;
  if (failures >= MAX_FAILURES) {
    await AsyncStorage.setItem(KEY, JSON.stringify({ failures, lockedUntil: now + LOCK_MS }));
    return LOCK_MS;
  }
  await AsyncStorage.setItem(KEY, JSON.stringify({ failures, lockedUntil: 0 }));
  return 0;
}

/** Borra los fallos, cuando el acceso sale bien. */
export async function resetFailures(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

/** Mensaje que ve el usuario mientras está bloqueado. */
export function lockedMessage(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return `Demasiados intentos. Espera ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`;
}

/**
 * Espera `promise` como máximo `ms`. Si tarda más, falla.
 * La petición de red no se cancela, pero la pantalla deja de esperar.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}
