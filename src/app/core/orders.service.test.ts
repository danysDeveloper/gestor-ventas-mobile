import { injectService } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { OrdersService } from './orders.service.ts';
import { SqliteStore } from './offline/sqlite-store.ts';
import { SyncService } from './offline/sync.service.ts';

vi.mock('./supabase.client.ts', () => ({ supabase: {} }));

test('updateStatus guarda el estado, encola el cambio y envía la cola', async () => {
  const local = {
    updateOrderStatus: vi.fn(async (_id: string, _status: string, _updatedAt: string) => undefined),
    enqueue: vi.fn(async (_input: unknown, _createdAt: string) => undefined),
  };
  const sync = { flush: vi.fn(async () => undefined) };
  const service = await injectService(OrdersService, {
    providers: [
      { provide: SqliteStore, useValue: local },
      { provide: SyncService, useValue: sync },
    ],
  });

  await service.updateStatus('o1', 'shipped');

  const iso = local.updateOrderStatus.mock.calls[0]?.[2];
  expect(iso).toEqual(expect.any(String));
  expect(local.updateOrderStatus).toHaveBeenCalledWith('o1', 'shipped', iso);
  expect(local.enqueue).toHaveBeenCalledWith(
    { kind: 'order_status', data: { orderId: 'o1', status: 'shipped' } },
    iso,
  );
  expect(sync.flush).toHaveBeenCalledTimes(1);
});
