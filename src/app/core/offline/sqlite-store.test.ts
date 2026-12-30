import { beforeEach, expect, test, vi } from 'vitest';
import type { ProductRow } from '../models/product.model.ts';
import { SqliteStore } from './sqlite-store.ts';

const mocks = vi.hoisted(() => {
  const runAsync = vi.fn(async (..._args: unknown[]) => undefined);
  const getFirstAsync = vi.fn(async (): Promise<unknown> => null);
  const getAllAsync = vi.fn(async (): Promise<unknown[]> => []);
  const execAsync = vi.fn(async () => undefined);
  const withTransactionAsync = vi.fn(async (callback: () => Promise<void>) => callback());
  const db = { runAsync, getFirstAsync, getAllAsync, execAsync, withTransactionAsync };
  const openDatabaseAsync = vi.fn(async () => db);
  return { runAsync, getFirstAsync, getAllAsync, execAsync, openDatabaseAsync };
});

vi.mock('expo-sqlite', () => ({ openDatabaseAsync: mocks.openDatabaseAsync }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getFirstAsync.mockResolvedValue(null);
  mocks.getAllAsync.mockResolvedValue([]);
});

function productRow(id: string): ProductRow {
  return {
    id,
    sku: 'SKU-1',
    name: 'Camiseta',
    description: null,
    images: null,
    price: 10,
    supplier_id: null,
    supplier_cost: null,
    commission_type: 'percent',
    commission_value: 5,
    stock: null,
    status: 'draft',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

test('updateProductStatus guarda la fila con el estado y la fecha nuevos', async () => {
  const iso = '2026-02-03T10:00:00Z';
  mocks.getFirstAsync.mockResolvedValueOnce({ data: JSON.stringify(productRow('p1')) });

  const store = new SqliteStore();
  await store.updateProductStatus('p1', 'paused', iso);

  const call = mocks.runAsync.mock.calls.find((args) =>
    String(args[0]).includes('INSERT INTO products'),
  );
  expect(call).toBeDefined();
  expect(call?.[1]).toBe('p1');
  expect(call?.[2]).toBe(iso);
  expect(JSON.parse(String(call?.[3]))).toMatchObject({ id: 'p1', status: 'paused' });
});

test('updateProductStatus no escribe si el producto no está en SQLite', async () => {
  const store = new SqliteStore();
  await store.updateProductStatus('nope', 'paused', '2026-02-03T10:00:00Z');

  expect(mocks.runAsync).not.toHaveBeenCalled();
});

test('pendingMutations conserva el kind real e ignora los desconocidos', async () => {
  mocks.getAllAsync.mockResolvedValueOnce([
    {
      id: 1,
      kind: 'order_status',
      data: JSON.stringify({ orderId: 'o1', status: 'shipped' }),
      created_at: '2026-01-01T00:00:00Z',
      tries: 0,
    },
    {
      id: 2,
      kind: 'product_status',
      data: JSON.stringify({ productId: 'p1', status: 'paused' }),
      created_at: '2026-01-02T00:00:00Z',
      tries: 1,
    },
    {
      id: 3,
      kind: 'otra_cosa',
      data: JSON.stringify({}),
      created_at: '2026-01-03T00:00:00Z',
      tries: 0,
    },
  ]);

  const store = new SqliteStore();
  const pending = await store.pendingMutations();

  expect(pending).toHaveLength(2);
  expect(pending[0]).toMatchObject({
    id: 1,
    kind: 'order_status',
    data: { orderId: 'o1', status: 'shipped' },
  });
  expect(pending[1]).toMatchObject({
    id: 2,
    kind: 'product_status',
    data: { productId: 'p1', status: 'paused' },
  });
});

test('enqueue guarda el tipo y los datos del cambio', async () => {
  const iso = '2026-02-03T10:00:00Z';

  const store = new SqliteStore();
  await store.enqueue(
    { kind: 'product_status', data: { productId: 'p1', status: 'paused' } },
    iso,
  );

  expect(mocks.runAsync).toHaveBeenCalledWith(
    expect.stringContaining('INSERT INTO mutations'),
    'product_status',
    JSON.stringify({ productId: 'p1', status: 'paused' }),
    iso,
  );
});
