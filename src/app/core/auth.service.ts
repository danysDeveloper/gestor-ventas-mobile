import { Injectable, signal } from '@angular/core';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase.client.ts';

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
   */
  async signIn(email: string, password: string): Promise<string | null> {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) return null;
      return isNetworkError(error) ? LOGIN_ERRORS.network : LOGIN_ERRORS.invalid;
    } catch {
      return LOGIN_ERRORS.network;
    }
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
