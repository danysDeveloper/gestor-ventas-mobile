import { signal, type Provider } from '@angular/core';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { DirectoryService, type DirectoryEntry } from '../core/directory.service.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { Directory } from './directory.ts';

const supplier: DirectoryEntry = {
  id: 'sup1',
  name: 'Electro Hogar',
  detail: '+53 5555-1111',
  phone: '+53 5555-1111',
  vales: [{ title: 'Recogida', template: 'Vale de {{cliente_nombre}}' }],
};

test('tocar un proveedor abre su edición con los vales', async () => {
  const providers: Provider[] = [
    {
      provide: DirectoryService,
      useValue: {
        list: vi.fn(async () => [supplier]),
        create: vi.fn(async () => supplier),
        updateSupplier: vi.fn(async () => {}),
      },
    },
    {
      provide: SyncService,
      useValue: { online: signal(true), pending: signal(0), syncing: signal(false) },
    },
  ];
  await render(Directory, { inputs: { kind: 'suppliers' }, providers });

  expect(await screen.findByText('+53 5555-1111 · 1 vale')).toBeTruthy();
  await userEvent.setup().press(screen.getByTestId('directory-row-sup1'));

  expect(await screen.findByText('Editar proveedor')).toBeTruthy();
  expect(screen.getByDisplayValue('Recogida')).toBeTruthy();
});
