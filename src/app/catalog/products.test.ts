import type { Provider } from '@angular/core';
import { render, screen, userEvent, type FakeFabricNode } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { Clipboard } from '@ng-native/expo/clipboard';
import { Dialogs } from '@ng-native/device';
import { CatalogService } from '../core/catalog.service.ts';
import { mapProduct, type Product, type ProductRow } from '../core/models/product.model.ts';
import { ProductImagesService } from '../core/product-images.service.ts';
import { Products } from './products.ts';

function row(overrides: Partial<ProductRow> = {}): ProductRow {
  return {
    id: 'p1',
    sku: 'SKU-1',
    name: 'Camiseta',
    description: null,
    images: [],
    price: 12.5,
    supplier_id: null,
    supplier_cost: null,
    commission_type: 'percent',
    commission_value: 10,
    stock: null,
    status: 'published',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function product(overrides: Partial<ProductRow> = {}): Product {
  return mapProduct(row(overrides));
}

function deferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
} {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface Options {
  products: Product[];
  answer?: number | null;
  updateStatus?: ReturnType<typeof vi.fn>;
  saveToGallery?: ReturnType<typeof vi.fn>;
  write?: ReturnType<typeof vi.fn>;
}

function providersWith(options: Options): Provider[] {
  const list = vi.fn(async () => options.products);
  return [
    {
      provide: CatalogService,
      useValue: {
        list,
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
    { provide: Clipboard, useValue: { write: options.write ?? vi.fn(async () => undefined) } },
  ];
}

test('muestra nombre, SKU, precio y estado', async () => {
  await render(Products, { providers: providersWith({ products: [product()] }) });

  expect(await screen.findByText('Camiseta')).toBeTruthy();
  expect(screen.getByText('SKU-1')).toBeTruthy();
  expect(screen.getByText('$12.50')).toBeTruthy();
  expect(screen.getByText('Publicado')).toBeTruthy();
});

test('el chip de stock bajo filtra la lista', async () => {
  await render(Products, {
    providers: providersWith({
      products: [product(), product({ id: 'p2', sku: 'SKU-2', name: 'Gorra', stock: 2 })],
    }),
  });

  await screen.findByText('Gorra');
  await userEvent.setup().press(screen.getByTestId('chip-low'));

  expect(screen.getByText('Gorra')).toBeTruthy();
  expect(screen.queryByText('Camiseta')).toBeNull();
});

test('informa cuando no hay productos', async () => {
  await render(Products, { providers: providersWith({ products: [] }) });

  expect(await screen.findByText('No hay productos')).toBeTruthy();
});

test('permite reintentar cuando falla la carga', async () => {
  const list = vi
    .fn()
    .mockRejectedValueOnce(new Error('sin red'))
    .mockResolvedValueOnce([product()]);
  await render(Products, {
    providers: [{ provide: CatalogService, useValue: { list } }],
  });

  expect(await screen.findByText('No se pudieron cargar los productos')).toBeTruthy();
  await userEvent.setup().press(screen.getByRole('button', { name: 'Reintentar' }));

  expect(await screen.findByText('Camiseta')).toBeTruthy();
});

test('ordena por fecha: el más reciente primero', async () => {
  const { fabric } = await render(Products, {
    providers: providersWith({
      products: [
        product({ id: 'p-old', name: 'Producto antiguo', created_at: '2026-01-01T00:00:00Z' }),
        product({ id: 'p-new', name: 'Producto reciente', created_at: '2026-03-01T00:00:00Z' }),
      ],
    }),
  });

  await screen.findByText('Producto reciente');
  const tree = fabric.render();
  expect(tree.indexOf('Producto reciente')).toBeGreaterThan(-1);
  expect(tree.indexOf('Producto reciente')).toBeLessThan(tree.indexOf('Producto antiguo'));
});

test('cambia el estado desde la píldora sin abrir el detalle', async () => {
  const updateStatus = vi.fn(async () => undefined);
  const select = vi.fn();
  const list = vi.fn(async () => [product()]);
  await render(Products, {
    providers: [
      { provide: CatalogService, useValue: { list, updateStatus } },
      { provide: ProductImagesService, useValue: { saveToGallery: vi.fn() } },
      {
        provide: Dialogs.SOURCE,
        useValue: {
          platform: 'android',
          alert: vi.fn(),
          list: (_t: string, _i: readonly string[], _c: string, answer: (n: number) => void) =>
            answer(2),
        },
      },
      { provide: Clipboard, useValue: { write: vi.fn(async () => undefined) } },
    ],
    on: { select },
  });

  await screen.findByText('Camiseta');
  await userEvent.setup().press(screen.getByTestId('product-status-p1'));

  expect(updateStatus).toHaveBeenCalledWith('p1', 'paused');
  expect(await screen.findByText('Pausado')).toBeTruthy();
  expect(await screen.findByText('Estado actualizado')).toBeTruthy();
  expect(select).not.toHaveBeenCalled();
  expect(list).toHaveBeenCalledTimes(1);
});

test('cancelar o elegir el estado actual no guarda nada', async () => {
  for (const answer of [null, 1]) {
    const updateStatus = vi.fn(async () => undefined);
    await render(Products, {
      providers: providersWith({ products: [product()], answer, updateStatus }),
    });

    await screen.findByText('Camiseta');
    await userEvent.setup().press(screen.getByTestId('product-status-p1'));

    expect(updateStatus).not.toHaveBeenCalled();
    expect(screen.queryByTestId('products-notice')).toBeNull();
  }
});

test('informa cuando el estado no se pudo guardar', async () => {
  const updateStatus = vi.fn(async () => Promise.reject(new Error('sin red')));
  await render(Products, {
    providers: providersWith({ products: [product()], answer: 2, updateStatus }),
  });

  await screen.findByText('Camiseta');
  await userEvent.setup().press(screen.getByTestId('product-status-p1'));

  expect(await screen.findByText('No se pudo actualizar el estado')).toBeTruthy();
});

test('ignora toques repetidos mientras guarda el estado', async () => {
  const pending = deferred<void>();
  const updateStatus = vi.fn(async () => pending.promise);
  await render(Products, {
    providers: providersWith({ products: [product()], answer: 2, updateStatus }),
  });

  await screen.findByText('Camiseta');
  const user = userEvent.setup();
  await user.press(screen.getByTestId('product-status-p1'));
  await user.press(screen.getByTestId('product-status-p1'));

  expect(updateStatus).toHaveBeenCalledTimes(1);
  pending.resolve();
  expect(await screen.findByText('Estado actualizado')).toBeTruthy();
});

test('el aviso queda fuera del scroll de la lista', async () => {
  await render(Products, {
    providers: providersWith({ products: [product()], answer: 2 }),
  });

  await screen.findByText('Camiseta');
  await userEvent.setup().press(screen.getByTestId('product-status-p1'));

  let node: FakeFabricNode | null | undefined = screen.getByTestId('products-notice');
  expect(node).toBeTruthy();
  const scroll = screen.getByTestId('products-scroll');
  let inside = false;
  for (node = node?.parent; node; node = node.parent) {
    if (node.handle === scroll.handle) inside = true;
  }
  expect(inside).toBe(false);
});

test('las acciones de la tarjeta no abren el detalle', async () => {
  const select = vi.fn();
  await render(Products, {
    providers: providersWith({
      products: [product()],
      answer: null,
      saveToGallery: vi.fn(async () => ({
        total: 0,
        saved: 0,
        failed: 0,
        permissionDenied: false,
      })),
    }),
    on: { select },
  });

  await screen.findByText('Camiseta');
  const user = userEvent.setup();
  await user.press(screen.getByTestId('product-status-p1'));
  await user.press(screen.getByTestId('product-publication-p1'));
  await user.press(screen.getByTestId('publication-close'));
  await user.press(screen.getByTestId('product-download-p1'));

  expect(select).not.toHaveBeenCalled();

  await user.press(screen.getByTestId('product-p1'));
  expect(select).toHaveBeenCalledWith('p1');
});

test('abre y cierra el anuncio desde la tarjeta', async () => {
  await render(Products, { providers: providersWith({ products: [product()] }) });

  await screen.findByText('Camiseta');
  await userEvent.setup().press(screen.getByTestId('product-publication-p1'));

  expect(await screen.findByText('Anuncio para Revolico')).toBeTruthy();

  await userEvent.setup().press(screen.getByTestId('publication-close'));
  expect(screen.queryByText('Anuncio para Revolico')).toBeNull();
});

test('descarga las imágenes y avisa del resultado', async () => {
  const pending = deferred<{
    total: number;
    saved: number;
    failed: number;
    permissionDenied: boolean;
  }>();
  const saveToGallery = vi.fn(async () => pending.promise);
  await render(Products, { providers: providersWith({ products: [product()], saveToGallery }) });

  await screen.findByText('Camiseta');
  const user = userEvent.setup();
  await user.press(screen.getByTestId('product-download-p1'));

  expect(await screen.findByText('Descargando…')).toBeTruthy();
  expect(screen.getByTestId('product-download-p1').props['accessibilityState']).toMatchObject({
    disabled: true,
  });
  await user.press(screen.getByTestId('product-download-p1'));
  expect(saveToGallery).toHaveBeenCalledTimes(1);

  pending.resolve({ total: 2, saved: 2, failed: 0, permissionDenied: false });

  expect(await screen.findByText('2 imágenes descargadas')).toBeTruthy();
  expect(await screen.findByText('Descargar')).toBeTruthy();
});

test('avisa cuando el producto no tiene imágenes', async () => {
  const saveToGallery = vi.fn(async () => ({
    total: 0,
    saved: 0,
    failed: 0,
    permissionDenied: false,
  }));
  await render(Products, { providers: providersWith({ products: [product()], saveToGallery }) });

  await screen.findByText('Camiseta');
  await userEvent.setup().press(screen.getByTestId('product-download-p1'));

  expect(await screen.findByText('El producto no tiene imágenes')).toBeTruthy();
});

test('avisa cuando la descarga falla', async () => {
  const saveToGallery = vi.fn(async () => Promise.reject(new Error('sin red')));
  await render(Products, { providers: providersWith({ products: [product()], saveToGallery }) });

  await screen.findByText('Camiseta');
  await userEvent.setup().press(screen.getByTestId('product-download-p1'));

  expect(await screen.findByText('No se pudieron descargar las imágenes')).toBeTruthy();
});
