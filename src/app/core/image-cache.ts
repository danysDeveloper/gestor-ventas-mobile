import * as FileSystem from 'expo-file-system/legacy';

const CACHE_DIR = `${FileSystem.cacheDirectory ?? ''}product-images/`;

/** Nombre de archivo estable y seguro a partir del path del bucket. */
function fileName(path: string): string {
  return path.replace(/[^a-zA-Z0-9.]+/g, '_');
}

/** Ruta local si la imagen ya está descargada; si no, `null`. */
export async function cachedFile(path: string): Promise<string | null> {
  if (!FileSystem.cacheDirectory) return null;
  const file = `${CACHE_DIR}${fileName(path)}`;
  try {
    const info = await FileSystem.getInfoAsync(file);
    return info.exists ? file : null;
  } catch {
    return null;
  }
}

/**
 * Copia la imagen al teléfono la primera vez.
 * Si falla, devuelve la URL firmada para que la baje la vista de imagen.
 */
export async function cachedImage(path: string, url: string): Promise<string> {
  const cached = await cachedFile(path);
  if (cached) return cached;

  try {
    await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true });
    const result = await FileSystem.downloadAsync(url, `${CACHE_DIR}${fileName(path)}`);
    return result.uri;
  } catch {
    return url;
  }
}
