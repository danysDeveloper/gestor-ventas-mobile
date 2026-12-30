import { signal, type Provider } from '@angular/core';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { DirectoryService, type DirectoryEntry } from '../core/directory.service.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { DirectoryForm } from './directory-form.ts';

const supplier: DirectoryEntry = {
  id: 'sup1',
  name: 'Electro Hogar',
  contactName: 'Luis',
  phone: '+53 5555-1111',
  vales: [{ title: 'Recogida', template: 'Vale de {{cliente_nombre}}' }],
};

function setup(options: { entry?: DirectoryEntry | null } = {}) {
  const create = vi.fn(async () => supplier);
  const updateSupplier = vi.fn(async () => {});
  const providers: Provider[] = [
    { provide: DirectoryService, useValue: { create, updateSupplier } },
    {
      provide: SyncService,
      useValue: { online: signal(true), pending: signal(0), syncing: signal(false) },
    },
  ];
  const saved = vi.fn();
  return { create, updateSupplier, saved, providers };
}

test('editar proveedor: precarga sus datos y vales y guarda los vales nuevos', async () => {
  const { updateSupplier, saved, providers } = setup({ entry: supplier });
  await render(
    DirectoryForm,
    {
      inputs: { kind: 'suppliers', entry: supplier },
      on: { saved },
      providers,
    },
  );

  expect(await screen.findByText('Editar proveedor')).toBeTruthy();
  expect(screen.getByDisplayValue('Electro Hogar')).toBeTruthy();
  expect(screen.getByDisplayValue('Recogida')).toBeTruthy();
  expect(screen.getByDisplayValue('Vale de {{cliente_nombre}}')).toBeTruthy();

  const user = userEvent.setup();
  await user.press(screen.getByTestId('supplier-vale-add'));
  await user.type(await screen.findByTestId('supplier-vale-title-1'), 'Entrega');
  await user.type(await screen.findByTestId('supplier-vale-template-1'), 'Entrega {{cliente_nombre}}');
  await user.press(screen.getByTestId('directory-form-save'));

  expect(updateSupplier).toHaveBeenCalledWith(
    'sup1',
    expect.objectContaining({
      name: 'Electro Hogar',
      phone: '+53 5555-1111',
      vales: [
        { title: 'Recogida', template: 'Vale de {{cliente_nombre}}' },
        { title: 'Entrega', template: 'Entrega {{cliente_nombre}}' },
      ],
    }),
  );
  expect(saved).toHaveBeenCalledTimes(1);
});

test('vale sin texto: muestra error y no guarda', async () => {
  const { updateSupplier, providers } = setup({ entry: supplier });
  await render(DirectoryForm, { inputs: { kind: 'suppliers', entry: supplier }, providers });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('supplier-vale-remove-0'));
  await user.press(screen.getByTestId('supplier-vale-add'));
  await user.type(await screen.findByTestId('supplier-vale-title-0'), 'Solo título');
  await user.press(screen.getByTestId('directory-form-save'));

  expect(await screen.findByText('El vale necesita título y texto')).toBeTruthy();
  expect(updateSupplier).not.toHaveBeenCalled();
});

test('alta de proveedor: crea con los vales llenos y descarta los vacíos', async () => {
  const { create, providers } = setup();
  await render(DirectoryForm, { inputs: { kind: 'suppliers' }, providers });

  const user = userEvent.setup();
  await user.type(screen.getByTestId('directory-name'), 'Nuevo');
  await user.press(screen.getByTestId('supplier-vale-add'));
  await user.type(await screen.findByTestId('supplier-vale-title-0'), 'Recogida');
  await user.type(await screen.findByTestId('supplier-vale-template-0'), 'Hola');
  await user.press(screen.getByTestId('supplier-vale-add'));
  await user.press(screen.getByTestId('directory-form-save'));

  expect(create).toHaveBeenCalledWith(
    'suppliers',
    expect.objectContaining({ name: 'Nuevo', vales: [{ title: 'Recogida', template: 'Hola' }] }),
  );
});
