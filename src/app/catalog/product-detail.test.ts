import type { Provider } from '@angular/core';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { Clipboard } from '@ng-native/expo/clipboard';
import { Dialogs } from '@ng-native/device';
import { CatalogService } from '../core/catalog.service.ts';
import { mapProduct, type ProductRow } from '../core/models/product.model.ts';
import { ProductImagesService } from '../core/product-images.service.ts';
import { ProductDetail } from './product-detail.ts';

const row: ProductRow = {
  id: 'p1',
  sku: 'SKU-1',
  name: 'Camiseta',
  description: 'Algodón suave',
  images: ['p1/foto.jpg'],
  price: 12.5,
  supplier_id: 's1',
  supplier_cost: 7,
  commission_type: 'percent',
  commission_value: 10,
  stock: 4,
  status: 'published',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function detail() {
  return {
    product: mapProduct(row, ['c1']),
    supplierName: 'Textiles Ana',
    channelNames: ['WhatsApp', 'Facebook'],
    imageUrls: [],
  };
}

interface Options {
  answer?: number | null;
  updateStatus?: ReturnType<typeof vi.fn>;
  saveToGallery?: ReturnType<typeof vi.fn>;
  get?: ReturnType<typeof vi.fn>;
}

function providersWith(options: Options): Provider[] {
  return [
    {
      provide: CatalogService,
      useValue: {
        get: options.get ?? vi.fn(async () => detail()),
        updateStatus: options.updateStatus ?? vi.fn(async () => undefined),
      },
    },
    {
      provide: ProductImagesService,
      useValue: {
        saveToGallery:
          options.saveToGallery ??
          vi.fn(async () => ({ total: 0, saved: 0, failed: 0, permissionDenied: false })),
      },
    },
    {
      provide: Dialogs.SOURCE,
      useValue: {
        platform: 'android',
        alert: vi.fn(),
        list: (
          _title: string,
          _items: readonly string[],
          _cancel: string,
          onResult: (index: number | null) => void,
        ) => onResult(options.answer ?? null),
      },
    },
    { provide: Clipboard, useValue: { write: vi.fn(async () => undefined) } },
  ];
}

test('muestra datos, proveedor, canales y comisión', async () => {
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: providersWith({}),
  });

  expect(await screen.findByText('Camiseta')).toBeTruthy();
  expect(screen.getByText('SKU: SKU-1')).toBeTruthy();
  expect(screen.getByText('Algodón suave')).toBeTruthy();
  expect(screen.getByText('Textiles Ana')).toBeTruthy();
  expect(screen.getByText('WhatsApp, Facebook')).toBeTruthy();
  expect(screen.getByText('$12.50')).toBeTruthy();
  expect(screen.getByText('10%')).toBeTruthy();
  expect(screen.getByText('4')).toBeTruthy();
  expect(screen.getByText('Publicado')).toBeTruthy();
});

test('muestra el error de carga', async () => {
  const catalog = { get: vi.fn(async () => Promise.reject(new Error('sin red'))) };
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: [
      { provide: CatalogService, useValue: catalog },
      { provide: ProductImagesService, useValue: {} },
    ],
  });

  expect(await screen.findByText('No se pudo cargar el producto')).toBeTruthy();
});

test('cambia el estado desde la píldora y avisa', async () => {
  const get = vi.fn(async () => detail());
  const updateStatus = vi.fn(async () => undefined);
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: providersWith({ get, updateStatus, answer: 2 }),
  });

  await screen.findByText('Publicado');
  await userEvent.setup().press(screen.getByTestId('detail-status'));

  expect(updateStatus).toHaveBeenCalledWith('p1', 'paused');
  expect(await screen.findByText('Pausado')).toBeTruthy();
  expect(screen.queryByText('Publicado')).toBeNull();
  expect(await screen.findByText('Estado actualizado')).toBeTruthy();
  expect(get).toHaveBeenCalledTimes(1);
});

test('cancelar o elegir el estado actual no guarda nada', async () => {
  for (const answer of [null, 1]) {
    const updateStatus = vi.fn(async () => undefined);
    await render(ProductDetail, {
      inputs: { productId: 'p1' },
      providers: providersWith({ answer, updateStatus }),
    });

    await screen.findByText('Publicado');
    await userEvent.setup().press(screen.getByTestId('detail-status'));

    expect(updateStatus).not.toHaveBeenCalled();
    expect(screen.queryByTestId('detail-notice')).toBeNull();
  }
});

test('informa cuando el estado no se pudo guardar', async () => {
  const updateStatus = vi.fn(async () => Promise.reject(new Error('sin red')));
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: providersWith({ updateStatus, answer: 2 }),
  });

  await screen.findByText('Publicado');
  await userEvent.setup().press(screen.getByTestId('detail-status'));

  expect(await screen.findByText('No se pudo actualizar el estado')).toBeTruthy();
});

test('ignora toques repetidos mientras guarda el estado', async () => {
  let resolve!: () => void;
  const updateStatus = vi.fn(
    async () =>
      new Promise<void>((res) => {
        resolve = res;
      }),
  );
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: providersWith({ updateStatus, answer: 2 }),
  });

  await screen.findByText('Publicado');
  const user = userEvent.setup();
  await user.press(screen.getByTestId('detail-status'));
  await user.press(screen.getByTestId('detail-status'));

  expect(updateStatus).toHaveBeenCalledTimes(1);
  resolve();
  expect(await screen.findByText('Estado actualizado')).toBeTruthy();
});

test('abre y cierra el anuncio desde el detalle', async () => {
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: providersWith({}),
  });

  await screen.findByText('Camiseta');
  await userEvent.setup().press(screen.getByTestId('detail-publication'));

  expect(await screen.findAllByText('Anuncio para Revolico')).toHaveLength(2);

  await userEvent.setup().press(screen.getByTestId('publication-close'));
  expect(screen.getAllByText('Anuncio para Revolico')).toHaveLength(1);
});

test('descarga las imágenes y avisa del resultado', async () => {
  let resolve!: (value: {
    total: number;
    saved: number;
    failed: number;
    permissionDenied: boolean;
  }) => void;
  const saveToGallery = vi.fn(
    async () =>
      new Promise<{ total: number; saved: number; failed: number; permissionDenied: boolean }>(
        (res) => {
          resolve = res;
        },
      ),
  );
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: providersWith({ saveToGallery }),
  });

  await screen.findByText('Camiseta');
  const user = userEvent.setup();
  await user.press(screen.getByTestId('detail-download'));

  expect(await screen.findByText('Descargando…')).toBeTruthy();
  expect(screen.getByTestId('detail-download').props['accessibilityState']).toMatchObject({
    disabled: true,
  });
  await user.press(screen.getByTestId('detail-download'));
  expect(saveToGallery).toHaveBeenCalledTimes(1);

  resolve({ total: 1, saved: 1, failed: 0, permissionDenied: false });

  expect(await screen.findByText('Imagen descargada')).toBeTruthy();
});

test('avisa cuando el producto no tiene imágenes', async () => {
  const saveToGallery = vi.fn(async () => ({
    total: 0,
    saved: 0,
    failed: 0,
    permissionDenied: false,
  }));
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: providersWith({ saveToGallery }),
  });

  await screen.findByText('Camiseta');
  await userEvent.setup().press(screen.getByTestId('detail-download'));

  expect(await screen.findByText('El producto no tiene imágenes')).toBeTruthy();
});

test('avisa cuando la descarga falla', async () => {
  const saveToGallery = vi.fn(async () => Promise.reject(new Error('sin red')));
  await render(ProductDetail, {
    inputs: { productId: 'p1' },
    providers: providersWith({ saveToGallery }),
  });

  await screen.findByText('Camiseta');
  await userEvent.setup().press(screen.getByTestId('detail-download'));

  expect(await screen.findByText('No se pudieron descargar las imágenes')).toBeTruthy();
});
