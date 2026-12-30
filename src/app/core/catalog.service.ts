import { Injectable, inject } from '@angular/core';
import { cachedFile, cachedImage, namedCachedImage } from './image-cache.ts';
import { publicationImageFileName } from './product-publication.ts';
import type { ProductImageFile } from './product-images.ts';
import {
  mapProduct,
  toProductRow,
  type Product,
  type ProductInput,
  type ProductRow,
  type ProductStatus,
} from './models/product.model.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';
import { supabase } from './supabase.client.ts';

const BUCKET = 'product-images';
/** Las URLs firmadas duran 1 hora; la copia local evita reusarlas. */
const SIGNED_URL_TTL_SECONDS = 3600;

export interface ProductDetail {
  product: Product;
  supplierName: string | null;
  channelNames: string[];
  /** Rutas locales (caché) o URLs firmadas de las imágenes. */
  imageUrls: string[];
}

/**
 * Catálogo de solo lectura con réplica local: sincroniza por `updated_at` y
 * lee siempre de SQLite, así funciona sin red.
 */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly local = inject(SqliteStore);
  private readonly sync = inject(SyncService);

  /** Productos activos de la copia local, sin tocar la red. */
  async cached(): Promise<Product[]> {
    const rows = await this.local.getProducts();
    return rows
      .map((row) => mapProduct(row))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Productos activos, ordenados por nombre, tras sincronizar. */
  async list(): Promise<Product[]> {
    const online = await this.sync.syncAll();
    const products = await this.cached();
    if (products.length === 0 && !online) throw new Error('offline');
    return products;
  }

  /** Producto de la copia local, sin tocar la red (sin proveedor ni imágenes). */
  async cachedGet(id: string): Promise<ProductDetail | null> {
    const row = await this.local.getProduct(id);
    if (!row) return null;
    return { product: mapProduct(row), supplierName: null, channelNames: [], imageUrls: [] };
  }

  /** Producto con proveedor, canales e imágenes. */
  async get(id: string): Promise<ProductDetail | null> {
    const online = await this.sync.syncAll();
    const row = await this.local.getProduct(id);
    if (!row && !online) throw new Error('offline');
    if (!row) return null;

    const channelIds = await this.channelIdsFor(row.id);
    const product = mapProduct(row, channelIds);
    const [supplierName, channelNames, imageUrls] = await Promise.all([
      this.supplierName(product.supplierId),
      this.channelNames(product.channelIds),
      this.imageUrls(product.images),
    ]);

    return { product, supplierName, channelNames, imageUrls };
  }

  /**
   * Crea un producto en Supabase con sus canales y lo copia a SQLite.
   * El SKU lo genera la base de datos.
   */
  async create(input: ProductInput): Promise<Product> {
    const { data, error } = await supabase
      .from('products')
      .insert(toProductRow(input))
      .select('*')
      .single();
    if (error) throw error;

    const row = data as ProductRow;
    if (input.channelIds.length > 0) {
      const { error: channelsError } = await supabase.from('product_channels').insert(
        input.channelIds.map((channelId) => ({
          product_id: row.id,
          channel_id: channelId,
        })),
      );
      if (channelsError) throw channelsError;
    }

    await this.local.putProducts([row]);
    return mapProduct(row, input.channelIds);
  }

  /**
   * Guarda el estado nuevo en SQLite y lo encola; se envía ahora o al volver
   * la red. Funciona sin conexión.
   */
  async updateStatus(id: string, status: ProductStatus): Promise<void> {
    const updatedAt = new Date().toISOString();
    await this.local.updateProductStatus(id, status, updatedAt);
    await this.local.enqueue(
      { kind: 'product_status', data: { productId: id, status } },
      updatedAt,
    );
    await this.sync.flush();
  }

  /**
   * Archivos locales con el nombre final (`SKU-1.jpg`) listos para la galería.
   * Sin red usa solo lo que ya está cacheado; devuelve únicamente lo disponible.
   */
  async productImageFiles(product: Product): Promise<ProductImageFile[]> {
    if (product.images.length === 0) return [];

    let signed: (string | null)[];
    try {
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(product.images, SIGNED_URL_TTL_SECONDS);
      if (error) throw error;
      signed = product.images.map((_, index) => data?.[index]?.signedUrl ?? null);
    } catch {
      signed = product.images.map(() => null);
    }

    const files = await Promise.all(
      product.images.map(async (path, index) => {
        const fileName = publicationImageFileName(product.sku, path, index);
        const uri = await namedCachedImage(path, signed[index] ?? null, fileName);
        return uri ? { fileName, uri } : null;
      }),
    );
    return files.filter((file): file is ProductImageFile => !!file);
  }

  /** URLs usables para mostrar imágenes: primero la copia local. */
  async imageUrls(paths: string[]): Promise<string[]> {
    if (paths.length === 0) return [];

    try {
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
      if (error) throw error;

      const urls = await Promise.all(
        paths.map(async (path, i) => {
          const signed = data?.[i]?.signedUrl;
          return signed ? cachedImage(path, signed) : null;
        }),
      );
      return urls.filter((url): url is string => !!url);
    } catch {
      // Sin red: solo sirven las imágenes que ya están en el teléfono.
      const local = await Promise.all(paths.map((path) => cachedFile(path)));
      return local.filter((url): url is string => !!url);
    }
  }

  /** Nombres de proveedor y canales: solo con red, si no quedan vacíos. */
  private async supplierName(supplierId?: string): Promise<string | null> {
    if (!supplierId) return null;
    try {
      const { data } = await supabase
        .from('suppliers')
        .select('name')
        .eq('id', supplierId)
        .maybeSingle();
      return (data as { name: string } | null)?.name ?? null;
    } catch {
      return null;
    }
  }

  private async channelNames(channelIds: string[]): Promise<string[]> {
    if (channelIds.length === 0) return [];
    try {
      const { data } = await supabase
        .from('channels')
        .select('name')
        .in('id', channelIds)
        .order('name', { ascending: true });
      return ((data ?? []) as { name: string }[]).map((row) => row.name);
    } catch {
      return [];
    }
  }

  /** Canales del producto: `product_channels` no se replica en el teléfono. */
  private async channelIdsFor(productId: string): Promise<string[]> {
    try {
      const { data, error } = await supabase
        .from('product_channels')
        .select('channel_id')
        .eq('product_id', productId);
      if (error) throw error;
      return ((data ?? []) as { channel_id: string }[]).map((row) => row.channel_id);
    } catch {
      return [];
    }
  }
}

export type { ProductRow };
