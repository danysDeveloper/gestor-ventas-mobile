import { Injectable, signal } from '@angular/core';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase.client.ts';
import {
  SIGN_IN_TIMEOUT_MS,
  lockedMessage,
  recordFailure,
  remainingMs,
  resetFailures,
  withTimeout,
} from './login-guard.ts';

/** Mensajes exactos que muestra la pantalla de acceso. */
export const LOGIN_ERRORS = {
  invalid: 'Correo o contraseña incorrectos',
  network: 'No se pudo conectar',
} as const;

/** Fallo de red: Supabase no llegó a responder. */
function isNetworkError(error: { status?: number; name?: string }): boolean {
  return error.status === 0 || error.name === 'AuthRetryableFetchError';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  /** Sesión activa, o `null` si no hay ninguna. */
  readonly session = signal<Session | null>(null);
  /** `true` cuando ya se leyó la sesión guardada en el dispositivo. */
  readonly ready = signal(false);

  constructor() {
    void this.restore();
    supabase.auth.onAuthStateChange((_event, session) => this.session.set(session));
  }

  /**
   * Entra con correo y contraseña.
   * Devuelve `null` si entró, o el mensaje de error que debe verse.
   *
   * Después de 5 contraseñas incorrectas seguidas, no pregunta a Supabase
   * durante 20 minutos. La espera máxima es `timeoutMs`.
   */
  async signIn(
    email: string,
    password: string,
    timeoutMs = SIGN_IN_TIMEOUT_MS,
  ): Promise<string | null> {
    const blocked = await remainingMs();
    if (blocked > 0) return lockedMessage(blocked);

    let error: { status?: number; name?: string } | null;
    try {
      const result = await withTimeout(
        supabase.auth.signInWithPassword({ email, password }),
        timeoutMs,
      );
      error = result.error;
    } catch {
      return LOGIN_ERRORS.network;
    }

    if (!error) {
      await resetFailures();
      return null;
    }
    if (isNetworkError(error)) return LOGIN_ERRORS.network;

    const nowBlocked = await recordFailure();
    return nowBlocked > 0 ? lockedMessage(nowBlocked) : LOGIN_ERRORS.invalid;
  }

  async signOut(): Promise<void> {
    await supabase.auth.signOut();
  }

  private async restore(): Promise<void> {
    try {
      const { data } = await supabase.auth.getSession();
      this.session.set(data.session);
    } catch {
      this.session.set(null);
    } finally {
      this.ready.set(true);
    }
  }
}
