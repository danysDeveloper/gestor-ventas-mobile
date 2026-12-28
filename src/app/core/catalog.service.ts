import { Injectable, inject } from '@angular/core';
import { cachedFile, cachedImage } from './image-cache.ts';
import {
  mapProduct,
  toProductRow,
  type Product,
  type ProductInput,
  type ProductRow,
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

  /** Productos activos, ordenados por nombre. */
  async list(): Promise<Product[]> {
    const online = await this.sync.syncAll();
    const rows = await this.local.getProducts();
    if (rows.length === 0 && !online) throw new Error('offline');

    return rows
      .map((row) => mapProduct(row))
      .sort((a, b) => a.name.localeCompare(b.name));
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
