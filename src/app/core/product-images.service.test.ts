import { injectService } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import type { Product, ProductRow } from './models/product.model.ts';
import { mapProduct } from './models/product.model.ts';
import { ProductImagesService } from './product-images.service.ts';

const mocks = vi.hoisted(() => ({
  MediaLibrary: class MediaLibrary {},
  CatalogService: class CatalogService {},
}));

vi.mock('@ng-native/expo/media-library', () => ({ MediaLibrary: mocks.MediaLibrary }));
vi.mock('./catalog.service.ts', () => ({ CatalogService: mocks.CatalogService }));

const row: ProductRow = {
  id: 'p1',
  sku: 'SKU-1',
  name: 'Camiseta',
  description: null,
  images: ['p1/a.jpg', 'p1/b.jpg'],
  price: 10,
  supplier_id: null,
  supplier_cost: null,
  commission_type: 'percent',
  commission_value: 5,
  stock: null,
  status: 'published',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function product(overrides: Partial<Product> = {}): Product {
  return { ...mapProduct(row), ...overrides };
}

async function serviceWith(
  productImageFiles: ReturnType<typeof vi.fn>,
  library: Record<string, unknown>,
): Promise<ProductImagesService> {
  return injectService(ProductImagesService, {
    providers: [
      { provide: mocks.CatalogService, useValue: { productImageFiles } },
      { provide: mocks.MediaLibrary, useValue: library },
    ],
  });
}

test('sin imágenes no toca la galería', async () => {
  const files = vi.fn();
  const album = vi.fn();
  const save = vi.fn();
  const createAlbum = vi.fn();
  const service = await serviceWith(files, { album, save, createAlbum });

  const result = await service.saveToGallery(product({ images: [] }));

  expect(result).toEqual({ total: 0, saved: 0, failed: 0, permissionDenied: false });
  expect(files).not.toHaveBeenCalled();
  expect(album).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  expect(createAlbum).not.toHaveBeenCalled();
});

test('con álbum existente guarda cada archivo en el álbum', async () => {
  const a1 = { id: 'a1' };
  const files = vi.fn(async () => [
    { fileName: 'SKU-1-1.jpg', uri: 'file:///1' },
    { fileName: 'SKU-1-2.jpg', uri: 'file:///2' },
  ]);
  const album = vi.fn(async () => a1);
  const save = vi.fn(async () => ({ id: 'asset' }));
  const createAlbum = vi.fn();
  const service = await serviceWith(files, { album, save, createAlbum });

  const result = await service.saveToGallery(product());

  expect(album).toHaveBeenCalledWith('Gestor de Ventas');
  expect(save).toHaveBeenNthCalledWith(1, 'file:///1', a1);
  expect(save).toHaveBeenNthCalledWith(2, 'file:///2', a1);
  expect(createAlbum).not.toHaveBeenCalled();
  expect(result).toEqual({ total: 2, saved: 2, failed: 0, permissionDenied: false });
});

test('sin álbum guarda y lo crea una sola vez', async () => {
  const files = vi.fn(async () => [
    { fileName: 'SKU-1-1.jpg', uri: 'file:///1' },
    { fileName: 'SKU-1-2.jpg', uri: 'file:///2' },
  ]);
  const a1 = { id: 'a1' };
  const album = vi.fn(async () => null);
  const save = vi
    .fn()
    .mockResolvedValueOnce({ id: 'asset1' })
    .mockResolvedValueOnce({ id: 'asset2' });
  const createAlbum = vi.fn(async () => a1);
  const service = await serviceWith(files, { album, save, createAlbum });

  const result = await service.saveToGallery(product());

  expect(album).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenNthCalledWith(1, 'file:///1');
  expect(createAlbum).toHaveBeenCalledWith('Gestor de Ventas', [{ id: 'asset1' }]);
  expect(save).toHaveBeenNthCalledWith(2, 'file:///2', a1);
  expect(result.saved).toBe(2);
});

test('permiso rechazado en la primera imagen corta el guardado', async () => {
  const files = vi.fn(async () => [
    { fileName: 'SKU-1-1.jpg', uri: 'file:///1' },
    { fileName: 'SKU-1-2.jpg', uri: 'file:///2' },
  ]);
  const album = vi.fn(async () => null);
  const save = vi.fn(async () => null);
  const createAlbum = vi.fn();
  const service = await serviceWith(files, { album, save, createAlbum });

  const result = await service.saveToGallery(product());

  expect(createAlbum).not.toHaveBeenCalled();
  expect(result).toEqual({ total: 2, saved: 0, failed: 2, permissionDenied: true });
});

test('permiso rechazado en la segunda tras guardar la primera', async () => {
  const files = vi.fn(async () => [
    { fileName: 'SKU-1-1.jpg', uri: 'file:///1' },
    { fileName: 'SKU-1-2.jpg', uri: 'file:///2' },
    { fileName: 'SKU-1-3.jpg', uri: 'file:///3' },
  ]);
  const album = vi.fn(async () => ({ id: 'a1' }));
  const save = vi
    .fn()
    .mockResolvedValueOnce({ id: 'asset1' })
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ id: 'asset3' });
  const service = await serviceWith(files, { album, save, createAlbum: vi.fn() });

  const result = await service.saveToGallery(product({ images: ['a', 'b', 'c'] }));

  expect(save).toHaveBeenCalledTimes(2);
  expect(result).toEqual({ total: 3, saved: 1, failed: 2, permissionDenied: true });
});

test('el fallo de una imagen no impide guardar la siguiente', async () => {
  const a1 = { id: 'a1' };
  const files = vi.fn(async () => [
    { fileName: 'SKU-1-1.jpg', uri: 'file:///1' },
    { fileName: 'SKU-1-2.jpg', uri: 'file:///2' },
  ]);
  const album = vi.fn(async () => a1);
  const save = vi
    .fn()
    .mockRejectedValueOnce(new Error('fallo'))
    .mockResolvedValueOnce({ id: 'asset2' });
  const service = await serviceWith(files, { album, save, createAlbum: vi.fn() });

  const result = await service.saveToGallery(product());

  expect(result).toEqual({ total: 2, saved: 1, failed: 1, permissionDenied: false });
});

test('archivos disponibles en parte cuentan como fallidas', async () => {
  const files = vi.fn(async () => [{ fileName: 'SKU-1-1.jpg', uri: 'file:///1' }]);
  const album = vi.fn(async () => ({ id: 'a1' }));
  const save = vi.fn(async () => ({ id: 'asset' }));
  const service = await serviceWith(files, { album, save, createAlbum: vi.fn() });

  const result = await service.saveToGallery(product());

  expect(result).toEqual({ total: 2, saved: 1, failed: 1, permissionDenied: false });
});
