/** Álbum de la galería donde se guardan las imágenes de producto. */
export const ALBUM_NAME = 'Gestor de Ventas';

/** Archivo listo para guardar en la galería. */
export interface ProductImageFile {
  fileName: string;
  uri: string;
}

/** Resultado de guardar las imágenes de un producto. */
export interface SaveImagesResult {
  total: number;
  saved: number;
  failed: number;
  permissionDenied: boolean;
}

/** Aviso del resultado, con los textos de la web. */
export function downloadImagesMessage(result: SaveImagesResult): string {
  if (result.total === 0) return 'El producto no tiene imágenes';
  if (result.permissionDenied) {
    return 'No se pudo guardar en la galería. Revisa el permiso de fotos.';
  }
  if (result.saved === result.total) {
    return result.saved === 1 ? 'Imagen descargada' : `${result.saved} imágenes descargadas`;
  }
  if (result.saved === 0) return 'No se pudieron descargar las imágenes';
  return `Se descargaron ${result.saved} de ${result.total} imágenes`;
}
