import { createClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment.ts';
import { sessionStorage } from './session-storage.ts';

/** Cliente único de Supabase para toda la app. */
export const supabase = createClient(environment.supabaseUrl, environment.supabaseAnonKey, {
  auth: {
    storage: sessionStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
