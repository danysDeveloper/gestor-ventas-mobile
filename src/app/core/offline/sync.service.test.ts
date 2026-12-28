import { injectService } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import type { LocalStore, PendingMutation } from './local-store.ts';
import { SqliteStore } from './sqlite-store.ts';
import { SyncService } from './sync.service.ts';

const supabaseMocks = vi.hoisted(() => {
  const eq = vi.fn();
  const update = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ update }));
  return { eq, update, from };
});

vi.mock('../supabase.client.ts', () => ({ supabase: { from: supabaseMocks.from } }));

const mutation: PendingMutation = {
  id: 1,
  kind: 'order_status',
  data: { orderId: 'o1', status: 'shipped' },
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

test('envía el cambio pendiente y lo quita de la cola', async () => {
  const store = localStub([mutation]);
  supabaseMocks.eq.mockResolvedValueOnce({ error: null });

  const sync = await syncWith(store);
  await sync.flush();

  expect(supabaseMocks.update).toHaveBeenCalledWith(
    expect.objectContaining({ status: 'shipped' }),
  );
  expect(supabaseMocks.eq).toHaveBeenCalledWith('id', 'o1');
  expect(store.removeMutation).toHaveBeenCalledWith(1);
  expect(store.bumpTries).not.toHaveBeenCalled();
  expect(sync.pending()).toBe(0);
});

test('deja de reintentar un cambio tras 5 intentos', async () => {
  const store = localStub([{ ...mutation, tries: 5 }]);

  const sync = await syncWith(store);
  await sync.flush();

  expect(supabaseMocks.update).not.toHaveBeenCalled();
  expect(store.removeMutation).not.toHaveBeenCalled();
  expect(store.bumpTries).not.toHaveBeenCalled();
});

test('si el envío falla, suma un intento y deja el cambio en la cola', async () => {
  const store = localStub([mutation]);
  supabaseMocks.eq.mockResolvedValueOnce({ error: { message: 'sin red' } });

  const sync = await syncWith(store);
  await sync.flush();

  expect(store.removeMutation).not.toHaveBeenCalled();
  expect(store.bumpTries).toHaveBeenCalledWith(1);
  expect(sync.pending()).toBe(1);
});
