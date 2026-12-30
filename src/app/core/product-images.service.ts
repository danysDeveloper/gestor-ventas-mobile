import { Injectable, inject } from '@angular/core';
import type { Album } from 'expo-media-library';
import { MediaLibrary } from '@ng-native/expo/media-library';
import { CatalogService } from './catalog.service.ts';
import type { Product } from './models/product.model.ts';
import { ALBUM_NAME, type SaveImagesResult } from './product-images.ts';

/**
 * Guarda las imágenes de un producto en la galería, en el álbum
 * «Gestor de Ventas», con los nombres `SKU-n.ext`.
 */
@Injectable({ providedIn: 'root' })
export class ProductImagesService {
  private readonly catalog = inject(CatalogService);
  private readonly library = inject(MediaLibrary);

  async saveToGallery(product: Product): Promise<SaveImagesResult> {
    const total = product.images.length;
    if (total === 0) return { total: 0, saved: 0, failed: 0, permissionDenied: false };

    const files = await this.catalog.productImageFiles(product);
    if (files.length === 0) return { total, saved: 0, failed: total, permissionDenied: false };

    let saved = 0;
    let permissionDenied = false;
    let album: Album | null | undefined;

    for (const file of files) {
      try {
        if (album === undefined) album = await this.library.album(ALBUM_NAME);

        if (album) {
          const asset = await this.library.save(file.uri, album);
          if (!asset) {
            permissionDenied = true;
            break;
          }
          saved++;
          continue;
        }

        const asset = await this.library.save(file.uri);
        if (!asset) {
          permissionDenied = true;
          break;
        }
        const created = await this.library.createAlbum(ALBUM_NAME, [asset]);
        if (!created) continue;
        album = created;
        saved++;
      } catch {
        // Una imagen que falla no impide intentar las demás.
      }
    }

    return { total, saved, failed: total - saved, permissionDenied };
  }
}
