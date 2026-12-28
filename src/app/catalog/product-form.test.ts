import { signal } from '@angular/core';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { CatalogService } from '../core/catalog.service.ts';
import { DirectoryService } from '../core/directory.service.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { ProductForm } from './product-form.ts';

function providers(online = true, create = vi.fn(async () => ({}))) {
  return [
    { provide: CatalogService, useValue: { create } },
    { provide: DirectoryService, useValue: { list: vi.fn(async () => []) } },
    {
      provide: SyncService,
      useValue: { online: signal(online), pending: signal(0), syncing: signal(false) },
    },
  ];
}

test('pide el nombre antes de crear', async () => {
  const create = vi.fn(async () => ({}));
  await render(ProductForm, { providers: providers(true, create) });

  await userEvent.setup().press(screen.getByTestId('product-form-save'));

  expect(await screen.findByText('El nombre es obligatorio')).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});

test('crea el producto con el precio y el estado elegidos', async () => {
  const create = vi.fn(async () => ({}));
  await render(ProductForm, { providers: providers(true, create) });

  const user = userEvent.setup();
  await user.type(screen.getByTestId('product-name'), 'Camiseta');
  await user.type(screen.getByTestId('product-price'), '12.5');
  await user.type(screen.getByTestId('product-commission-value'), '10');
  await user.press(screen.getByTestId('product-form-save'));

  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({
      name: 'Camiseta',
      price: 12.5,
      commissionType: 'percent',
      commissionValue: 10,
      status: 'draft',
    }),
  );
});

test('sin red avisa y no crea', async () => {
  const create = vi.fn(async () => ({}));
  await render(ProductForm, { providers: providers(false, create) });

  const user = userEvent.setup();
  await user.type(screen.getByTestId('product-name'), 'Camiseta');
  await user.type(screen.getByTestId('product-price'), '12.5');
  await user.type(screen.getByTestId('product-commission-value'), '10');
  await user.press(screen.getByTestId('product-form-save'));

  expect(await screen.findByText('Necesitas conexión para crear')).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});
