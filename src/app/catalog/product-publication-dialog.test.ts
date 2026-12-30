import { fireEvent, render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { Clipboard } from '@ng-native/expo/clipboard';
import { mapProduct, type Product, type ProductRow } from '../core/models/product.model.ts';
import { ProductPublicationDialog } from './product-publication-dialog.ts';

const row: ProductRow = {
  id: 'p1',
  sku: 'SKU-1',
  name: 'Camiseta',
  description: 'Algodón suave',
  images: [],
  price: 1450.5,
  supplier_id: null,
  supplier_cost: null,
  commission_type: 'percent',
  commission_value: 10,
  stock: null,
  status: 'published',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function product(overrides: Partial<Product> = {}): Product {
  return { ...mapProduct(row), ...overrides };
}

async function renderDialog(
  item: Product,
  write: ReturnType<typeof vi.fn>,
): Promise<Awaited<ReturnType<typeof render<ProductPublicationDialog>>>> {
  return render(ProductPublicationDialog, {
    inputs: { product: item },
    providers: [{ provide: Clipboard, useValue: { write } }],
  });
}

test('muestra los textos, los campos y los botones del anuncio', async () => {
  const write = vi.fn(async () => undefined);
  await renderDialog(product(), write);

  expect(await screen.findByText('Anuncio para Revolico')).toBeTruthy();
  expect(screen.getByText('Cerrar')).toBeTruthy();
  expect(
    screen.getByText('Copia cada campo y selecciona USD en Revolico. La publicación es manual.'),
  ).toBeTruthy();
  expect(screen.getByText('Título')).toBeTruthy();
  expect(screen.getByText('Camiseta')).toBeTruthy();
  expect(screen.getByText('Precio (USD)')).toBeTruthy();
  expect(screen.getByText('1450.50')).toBeTruthy();
  expect(screen.getByText('Descripción')).toBeTruthy();
  expect(screen.getByText('Algodón suave')).toBeTruthy();
  expect(screen.getByText('Copiar título')).toBeTruthy();
  expect(screen.getByText('Copiar precio (usd)')).toBeTruthy();
  expect(screen.getByText('Copiar descripción')).toBeTruthy();
});

test('copia cada campo con su aviso', async () => {
  const write = vi.fn(async () => undefined);
  await renderDialog(product(), write);
  const user = userEvent.setup();

  await user.press(screen.getByTestId('copy-title'));
  expect(write).toHaveBeenLastCalledWith('Camiseta');
  expect(await screen.findByText('Título copiado')).toBeTruthy();

  await user.press(screen.getByTestId('copy-price'));
  expect(write).toHaveBeenLastCalledWith('1450.50');
  expect(await screen.findByText('Precio copiado')).toBeTruthy();

  await user.press(screen.getByTestId('copy-description'));
  expect(write).toHaveBeenLastCalledWith('Algodón suave');
  expect(await screen.findByText('Descripción copiada')).toBeTruthy();
});

test('informa cuando el portapapeles falla', async () => {
  const write = vi.fn(async () => Promise.reject(new Error('denegado')));
  await renderDialog(product(), write);

  await userEvent.setup().press(screen.getByTestId('copy-title'));

  expect(await screen.findByText('No se pudo copiar al portapapeles')).toBeTruthy();
});

test('sin descripción el botón queda deshabilitado y no copia', async () => {
  const write = vi.fn(async () => undefined);
  await renderDialog(product({ description: undefined }), write);

  const button = screen.getByTestId('copy-description');
  expect(button.props['accessibilityState']).toMatchObject({ disabled: true });

  await userEvent.setup().press(button);
  expect(write).not.toHaveBeenCalled();
});

test('el botón Cerrar emite closed', async () => {
  const write = vi.fn(async () => undefined);
  const closed = vi.fn();
  await render(ProductPublicationDialog, {
    inputs: { product: product() },
    on: { closed },
    providers: [{ provide: Clipboard, useValue: { write } }],
  });

  await userEvent.setup().press(screen.getByTestId('publication-close'));

  expect(closed).toHaveBeenCalledTimes(1);
});

test('el botón atrás del sistema cierra el modal', async () => {
  const write = vi.fn(async () => undefined);
  const closed = vi.fn();
  const { fabric } = await render(ProductPublicationDialog, {
    inputs: { product: product() },
    on: { closed },
    providers: [{ provide: Clipboard, useValue: { write } }],
  });

  const modal = fabric.find('ModalHostView');
  expect(modal).toBeTruthy();
  await fireEvent(modal as NonNullable<typeof modal>, 'requestClose');

  expect(closed).toHaveBeenCalledTimes(1);
});
