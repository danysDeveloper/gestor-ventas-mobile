import { vi } from 'vitest';

// En Node no existen los módulos nativos: se usan versiones en memoria/falsas.

vi.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    default: {
      getItem: async (key: string) => store.get(key) ?? null,
      setItem: async (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: async (key: string) => {
        store.delete(key);
      },
      clear: async () => store.clear(),
    },
  };
});

vi.mock('expo-file-system/legacy', () => ({
  cacheDirectory: null,
  getInfoAsync: async () => ({ exists: false }),
  makeDirectoryAsync: async () => undefined,
  downloadAsync: async (_url: string, fileUri: string) => ({ uri: fileUri, status: 200 }),
}));

// SQLite y la red solo existen en el dispositivo. Los tests usan dobles
// de `LocalStore` y de `SyncService`.
vi.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => {
    throw new Error('expo-sqlite no está disponible en Node');
  },
}));

vi.mock('@react-native-community/netinfo', () => ({
  default: { addEventListener: () => () => undefined },
}));
