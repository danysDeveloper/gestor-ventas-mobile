import { injectService } from '@ng-native/testing';
import { beforeEach, expect, test, vi } from 'vitest';
import { CatalogService } from './catalog.service.ts';
import type { Product, ProductRow } from './models/product.model.ts';
import { mapProduct } from './models/product.model.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';

const supa = vi.hoisted(() => ({ createSignedUrls: vi.fn() }));
const images = vi.hoisted(() => ({ namedCachedImage: vi.fn() }));

vi.mock('./image-cache.ts', () => ({
  cachedFile: vi.fn(async () => null),
  cachedImage: vi.fn(async () => null),
  namedCachedImage: images.namedCachedImage,
}));

vi.mock('./product-publication.ts', () => ({
  publicationImageFileName: (sku: string, path: string, index: number) =>
    `${sku}-${index + 1}.${path.split('.').pop()}`,
}));

vi.mock('./supabase.client.ts', () => ({
  supabase: {
    storage: { from: () => ({ createSignedUrls: supa.createSignedUrls }) },
  },
}));

function productRow(id: string, name: string, createdAt: string): ProductRow {
  return {
    id,
    sku: id,
    name,
    description: null,
    images: null,
    price: 10,
    supplier_id: null,
    supplier_cost: null,
    commission_type: 'percent',
    commission_value: 5,
    stock: null,
    status: 'draft',
    created_at: createdAt,
    updated_at: createdAt,
  };
}

function product(overrides: Partial<Product> = {}): Product {
  return { ...mapProduct(productRow('A', 'Camiseta', '2026-01-01T00:00:00Z')), ...overrides };
}

async function serviceWith(
  local: Record<string, unknown>,
  sync: Record<string, unknown>,
): Promise<CatalogService> {
  return injectService(CatalogService, {
    providers: [
      { provide: SqliteStore, useValue: local },
      { provide: SyncService, useValue: sync },
    ],
  });
}

beforeEach(() => {
  supa.createSignedUrls.mockReset();
  images.namedCachedImage.mockReset();
});

test('updateStatus actualiza SQLite, encola el cambio y envía la cola', async () => {
  const local = {
    updateProductStatus: vi.fn(async (_id: string, _status: string, _updatedAt: string) => undefined),
    enqueue: vi.fn(async (_input: unknown, _createdAt: string) => undefined),
  };
  const sync = { flush: vi.fn(async () => undefined) };
  const service = await serviceWith(local, sync);

  await service.updateStatus('p1', 'paused');

  const iso = local.updateProductStatus.mock.calls[0]?.[2];
  expect(iso).toEqual(expect.any(String));
  expect(local.updateProductStatus).toHaveBeenCalledWith('p1', 'paused', iso);
  expect(local.enqueue).toHaveBeenCalledWith(
    { kind: 'product_status', data: { productId: 'p1', status: 'paused' } },
    iso,
  );
  expect(local.updateProductStatus.mock.invocationCallOrder[0]).toBeLessThan(
    local.enqueue.mock.invocationCallOrder[0],
  );
  expect(local.enqueue.mock.invocationCallOrder[0]).toBeLessThan(
    sync.flush.mock.invocationCallOrder[0],
  );
});

test('list sigue ordenando por nombre, no por fecha', async () => {
  const local = {
    getProducts: vi.fn(async () => [
      productRow('p1', 'Zapato', '2026-03-01T00:00:00Z'),
      productRow('p2', 'Camiseta', '2026-01-01T00:00:00Z'),
    ]),
  };
  const sync = { syncAll: vi.fn(async () => true) };
  const service = await serviceWith(local, sync);

  const products = await service.list();

  expect(products.map((item) => item.name)).toEqual(['Camiseta', 'Zapato']);
});

test('productImageFiles sin imágenes no firma nada', async () => {
  const service = await serviceWith({}, {});

  const files = await service.productImageFiles(product());

  expect(files).toEqual([]);
  expect(supa.createSignedUrls).not.toHaveBeenCalled();
});

test('productImageFiles firma una vez y nombra cada archivo con el SKU', async () => {
  supa.createSignedUrls.mockResolvedValue({
    data: [{ signedUrl: 'https://s1' }, { signedUrl: 'https://s2' }],
    error: null,
  });
  images.namedCachedImage
    .mockResolvedValueOnce('file:///a')
    .mockResolvedValueOnce(null);
  const service = await serviceWith({}, {});

  const files = await service.productImageFiles(
    product({ images: ['p1/a.jpg', 'p2/b.png'] }),
  );

  expect(supa.createSignedUrls).toHaveBeenCalledWith(['p1/a.jpg', 'p2/b.png'], 3600);
  expect(images.namedCachedImage).toHaveBeenNthCalledWith(1, 'p1/a.jpg', 'https://s1', 'A-1.jpg');
  expect(images.namedCachedImage).toHaveBeenNthCalledWith(2, 'p2/b.png', 'https://s2', 'A-2.png');
  expect(files).toEqual([{ fileName: 'A-1.jpg', uri: 'file:///a' }]);
});

test('productImageFiles sin red usa solo la caché local', async () => {
  supa.createSignedUrls.mockResolvedValue({ data: null, error: { message: 'sin red' } });
  images.namedCachedImage.mockResolvedValue('file:///cache/a');
  const service = await serviceWith({}, {});

  const files = await service.productImageFiles(product({ images: ['p1/a.jpg'] }));

  expect(images.namedCachedImage).toHaveBeenCalledWith('p1/a.jpg', null, 'A-1.jpg');
  expect(files).toEqual([{ fileName: 'A-1.jpg', uri: 'file:///cache/a' }]);
});
