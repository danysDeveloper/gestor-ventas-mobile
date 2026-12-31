import { injectService } from '@ng-native/testing';
import { beforeEach, expect, test, vi } from 'vitest';
import type { LocalStore, PendingMutation } from './local-store.ts';
import { SqliteStore } from './sqlite-store.ts';
import { SyncService } from './sync.service.ts';

const supabaseMocks = vi.hoisted(() => {
  interface Call {
    table: string;
    column?: string;
    value?: unknown;
    values?: unknown;
  }
  const state = {
    rows: {} as Record<string, { data: unknown; error: unknown }>,
    errors: {} as Record<string, unknown>,
    updates: [] as Call[],
    eqs: [] as Call[],
    isCalls: [] as Call[],
  };

  const builder = (table: string) => {
    const self: Record<string, unknown> = {};
    const same = () => self;
    self['select'] = same;
    self['is'] = same;
    self['gt'] = same;
    self['in'] = same;
    self['order'] = same;
    self['then'] = (resolve: unknown, reject: unknown) =>
      Promise.resolve(state.rows[table] ?? { data: [], error: null }).then(
        resolve as (value: unknown) => unknown,
        reject as (reason: unknown) => unknown,
      );
    return self;
  };

  const eqResult = (table: string) => ({
    is: (column: string, value: unknown) => {
      state.isCalls.push({ table, column, value });
      return Promise.resolve({ error: state.errors[table] ?? null });
    },
    then: (resolve: unknown, reject: unknown) =>
      Promise.resolve({ error: state.errors[table] ?? null }).then(
        resolve as (value: unknown) => unknown,
        reject as (reason: unknown) => unknown,
      ),
  });

  const from = (table: string) => ({
    select: () => builder(table),
    update: (values: unknown) => {
      state.updates.push({ table, values });
      return {
        eq: (column: string, value: unknown) => {
          state.eqs.push({ table, column, value });
          return eqResult(table);
        },
      };
    },
  });

  return { state, from };
});

vi.mock('../supabase.client.ts', () => ({ supabase: { from: supabaseMocks.from } }));

const orderMutation: PendingMutation = {
  id: 1,
  kind: 'order_status',
  data: { orderId: 'o1', status: 'shipped' },
  createdAt: '2026-02-03T10:00:00Z',
  tries: 0,
};

const productMutation: PendingMutation = {
  id: 2,
  kind: 'product_status',
  data: { productId: 'p1', status: 'paused' },
  createdAt: '2026-02-03T10:00:00Z',
  tries: 0,
};

function localStub(queue: PendingMutation[]): LocalStore {
  const store = [...queue];
  return {
    init: vi.fn(async () => undefined),
    lastSync: vi.fn(async () => null),
    setLastSync: vi.fn(async () => undefined),
    putProducts: vi.fn(async () => undefined),
    getProducts: vi.fn(async () => []),
    getProduct: vi.fn(async () => null),
    updateProductStatus: vi.fn(async () => undefined),
    putOrders: vi.fn(async () => undefined),
    getOrders: vi.fn(async () => []),
    getOrder: vi.fn(async () => null),
    updateOrderStatus: vi.fn(async () => undefined),
    putOrderItems: vi.fn(async () => undefined),
    getOrderItems: vi.fn(async () => []),
    putCustomers: vi.fn(async () => undefined),
    getCustomers: vi.fn(async () => []),
    putWholesaleOffers: vi.fn(async () => undefined),
    getWholesaleOffers: vi.fn(async () => []),
    getWholesaleOffer: vi.fn(async () => null),
    putScammers: vi.fn(async () => undefined),
    getScammers: vi.fn(async () => []),
    putFollowUps: vi.fn(async () => undefined),
    getFollowUps: vi.fn(async () => []),
    enqueue: vi.fn(async () => undefined),
    pendingMutations: vi.fn(async () => [...store]),
    removeMutation: vi.fn(async (id: number) => {
      const index = store.findIndex((item) => item.id === id);
      if (index >= 0) store.splice(index, 1);
    }),
    bumpTries: vi.fn(async () => undefined),
  };
}

async function syncWith(store: LocalStore): Promise<SyncService> {
  return injectService(SyncService, {
    providers: [{ provide: SqliteStore, useValue: store }],
  });
}

beforeEach(() => {
  supabaseMocks.state.rows = {};
  supabaseMocks.state.errors = {};
  supabaseMocks.state.updates = [];
  supabaseMocks.state.eqs = [];
  supabaseMocks.state.isCalls = [];
});

test('envía el cambio de pedido pendiente y lo quita de la cola', async () => {
  const store = localStub([orderMutation]);

  const sync = await syncWith(store);
  await sync.flush();

  expect(supabaseMocks.state.updates).toContainEqual({
    table: 'orders',
    values: expect.objectContaining({ status: 'shipped' }),
  });
  expect(supabaseMocks.state.eqs).toContainEqual({
    table: 'orders',
    column: 'id',
    value: 'o1',
  });
  expect(store.removeMutation).toHaveBeenCalledWith(1);
  expect(store.bumpTries).not.toHaveBeenCalled();
  expect(sync.pending()).toBe(0);
});

test('envía el cambio de producto con deleted_at nulo y sin tocar pedidos', async () => {
  const store = localStub([productMutation]);

  const sync = await syncWith(store);
  await sync.flush();

  expect(supabaseMocks.state.updates).toHaveLength(1);
  expect(supabaseMocks.state.updates[0]?.table).toBe('products');
  expect(supabaseMocks.state.updates[0]?.values).toMatchObject({ status: 'paused' });
  expect(supabaseMocks.state.eqs).toContainEqual({
    table: 'products',
    column: 'id',
    value: 'p1',
  });
  expect(supabaseMocks.state.isCalls).toContainEqual({
    table: 'products',
    column: 'deleted_at',
    value: null,
  });
  expect(store.removeMutation).toHaveBeenCalledWith(2);
  expect(sync.pending()).toBe(0);
});

test('deja de reintentar un cambio tras 5 intentos', async () => {
  const store = localStub([{ ...orderMutation, tries: 5 }]);

  const sync = await syncWith(store);
  await sync.flush();

  expect(supabaseMocks.state.updates).toHaveLength(0);
  expect(store.removeMutation).not.toHaveBeenCalled();
  expect(store.bumpTries).not.toHaveBeenCalled();
});

test('si el envío falla, suma un intento y corta el lote', async () => {
  const store = localStub([productMutation, orderMutation]);
  supabaseMocks.state.errors = { products: { message: 'sin red' } };

  const sync = await syncWith(store);
  await sync.flush();

  expect(store.removeMutation).not.toHaveBeenCalled();
  expect(store.bumpTries).toHaveBeenCalledWith(2);
  expect(supabaseMocks.state.updates).toHaveLength(1);
  expect(supabaseMocks.state.updates[0]?.table).toBe('products');
  expect(sync.pending()).toBe(2);
});

test('pull no pisa productos ni pedidos con un cambio pendiente', async () => {
  const store = localStub([productMutation, orderMutation]);
  supabaseMocks.state.rows = {
    products: {
      data: [
        { id: 'p1', updated_at: '2026-02-01T00:00:00Z' },
        { id: 'p2', updated_at: '2026-02-01T00:00:00Z' },
      ],
      error: null,
    },
    orders: {
      data: [
        { id: 'o1', updated_at: '2026-02-01T00:00:00Z' },
        { id: 'o2', updated_at: '2026-02-01T00:00:00Z' },
      ],
      error: null,
    },
  };

  const sync = await syncWith(store);
  const ok = await sync.syncAll();

  expect(ok).toBe(true);
  expect(store.putProducts).toHaveBeenCalledWith([{ id: 'p2', updated_at: '2026-02-01T00:00:00Z' }]);
  expect(store.putOrders).toHaveBeenCalledWith([{ id: 'o2', updated_at: '2026-02-01T00:00:00Z' }]);
  expect(store.setLastSync).toHaveBeenCalled();
});
