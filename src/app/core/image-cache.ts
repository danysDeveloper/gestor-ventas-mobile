import * as FileSystem from 'expo-file-system/legacy';

const CACHE_DIR = `${FileSystem.cacheDirectory ?? ''}product-images/`;

/** Clave de caché estable y segura a partir del path del bucket. */
function cacheKey(path: string): string {
  const key = path.replace(/[^a-zA-Z0-9.]+/g, '_');
  return key === '' || key === '.' || key === '..' ? '_' : key;
}

/** Ruta local si la imagen ya está descargada; si no, `null`. */
export async function cachedFile(path: string): Promise<string | null> {
  if (!FileSystem.cacheDirectory) return null;
  const file = `${CACHE_DIR}${cacheKey(path)}`;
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
    const result = await FileSystem.downloadAsync(url, `${CACHE_DIR}${cacheKey(path)}`);
    return result.uri;
  } catch {
    return url;
  }
}

/**
 * Copia local con el nombre final (`SKU-1.jpg`) en una carpeta por imagen de
 * origen, para que dos productos no se pisen. Si ya existe, la reutiliza.
 */
export async function namedCachedImage(
  path: string,
  signedUrl: string | null,
  fileName: string,
): Promise<string | null> {
  if (!FileSystem.cacheDirectory) return null;

  const dir = `${CACHE_DIR}named/${cacheKey(path)}/`;
  const target = `${dir}${fileName}`;

  try {
    const existing = await FileSystem.getInfoAsync(target);
    if (existing.exists) return target;

    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });

    const cached = await cachedFile(path);
    if (cached) {
      await FileSystem.copyAsync({ from: cached, to: target });
      return target;
    }
    if (!signedUrl) return null;

    const result = await FileSystem.downloadAsync(signedUrl, target);
    return result.uri;
  } catch {
    return null;
  }
}
