import type { Product } from './models/product.model.ts';

/** Campos listos para copiar en el anuncio manual de un producto. */
export interface ProductPublication {
  title: string;
  price: string;
  description: string;
}

/** Precio del anuncio: entero sin decimales (1450) y con centavos a 2 (1450.50). */
export function formatPublicationPrice(price: number): string {
  return Number.isInteger(price) ? String(price) : price.toFixed(2);
}

/** Construye los campos del anuncio directamente desde el producto. */
export function buildProductPublication(
  product: Pick<Product, 'name' | 'price' | 'description'>,
): ProductPublication {
  return {
    title: product.name,
    price: formatPublicationPrice(product.price),
    description: product.description ?? '',
  };
}

/** Extensión segura (minúsculas, alfanumérica) del path de una imagen; `jpg` por defecto. */
function imageExtension(path: string): string {
  const file = path.split('/').pop() ?? '';
  const dot = file.lastIndexOf('.');
  if (dot <= 0) return 'jpg';
  const ext = file.slice(dot + 1).toLowerCase();
  return /^[a-z0-9]{1,5}$/.test(ext) ? ext : 'jpg';
}

/** Base de nombre de archivo segura a partir del SKU; `producto` si queda vacía. */
function skuFileBase(sku: string): string {
  const cleaned = sku
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'producto';
}

/** Nombre de archivo de la imagen `index` (0-based): `SKU-1.jpg`, `SKU-2.png`… */
export function publicationImageFileName(sku: string, path: string, index: number): string {
  return `${skuFileBase(sku)}-${index + 1}.${imageExtension(path)}`;
}
