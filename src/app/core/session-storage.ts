import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Almacén que Supabase usa para guardar el token en el dispositivo.
 * Así la sesión sigue abierta al cerrar y volver a abrir la app.
 */
export const sessionStorage = {
  getItem: (key: string): Promise<string | null> => AsyncStorage.getItem(key),
  setItem: (key: string, value: string): Promise<void> => AsyncStorage.setItem(key, value),
  removeItem: (key: string): Promise<void> => AsyncStorage.removeItem(key),
};
