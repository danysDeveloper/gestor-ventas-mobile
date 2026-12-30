import { signal, type Provider } from '@angular/core';
import { DeepLinks, Dialogs } from '@ng-native/device';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { CatalogService } from '../core/catalog.service.ts';
import { CustomersService } from '../core/customers.service.ts';
import { DirectoryService, type DirectoryEntry } from '../core/directory.service.ts';
import type { CustomerRow } from '../core/models/order.model.ts';
import { mapProduct, type ProductRow } from '../core/models/product.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { OrdersService } from '../core/orders.service.ts';
import { OrderForm } from './order-form.ts';

const row: ProductRow = {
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
};

const rowWithSupplier: ProductRow = {
  ...row,
  id: 'p2',
  sku: 'SKU-2',
  name: 'Nevera',
  price: 20,
  supplier_id: 'sup1',
  supplier_cost: 8,
  commission_type: 'fixed',
  commission_value: 0,
};

const customer: CustomerRow = {
  id: 'c1',
  name: 'Ana',
  phone: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const supplier: DirectoryEntry = {
  id: 'sup1',
  name: 'Electro Hogar',
  detail: '+53 5555-1111',
  phone: '+53 5555-1111',
  vales: [
    {
      title: 'Recogida',
      template:
        'VALE para {{cliente_nombre}}\nProducto: {{producto}}\nPrecio nuestro: {{precio_proveedor}}\nTotal: {{total}}',
    },
  ],
};

const supplierNoPhone: DirectoryEntry = {
  id: 'sup1',
  name: 'Sin Teléfono',
  vales: [{ title: 'Recogida', template: 'Vale de {{cliente_nombre}}' }],
};

interface Setup {
  create?: () => Promise<unknown>;
  customers?: CustomerRow[];
  answer?: number | null;
  createCustomer?: (input: { name: string }) => Promise<CustomerRow>;
  products?: ProductRow[];
  suppliers?: DirectoryEntry[];
}

function setup(options: Setup = {}) {
  const create = options.create ?? vi.fn(async () => ({}));
  const createCustomer =
    options.createCustomer ?? vi.fn(async (input: { name: string }) => ({ ...customer, name: input.name }));
  const openLink = vi.fn();
  const productRows = options.products ?? [row];
  const supplierEntries = options.suppliers ?? [];
  const providers: Provider[] = [
    { provide: OrdersService, useValue: { create } },
    {
      provide: CatalogService,
      useValue: {
        cached: vi.fn(async () => []),
        list: vi.fn(async () => productRows.map((p) => mapProduct(p))),
      },
    },
    {
      provide: CustomersService,
      useValue: {
        cached: vi.fn(async () => []),
        list: vi.fn(async () => options.customers ?? []),
        create: createCustomer,
      },
    },
    {
      provide: DirectoryService,
      useValue: {
        list: vi.fn(async (kind: string) => (kind === 'suppliers' ? supplierEntries : [])),
      },
    },
    {
      provide: SyncService,
      useValue: { online: signal(true), pending: signal(0), syncing: signal(false) },
    },
    { provide: DeepLinks, useValue: { open: openLink } },
    {
      provide: Dialogs.SOURCE,
      useValue: {
        platform: 'android',
        // Android usa alerta con tres botones y diálogo de filas con más.
        alert: (
          _title: string,
          _message: string | undefined,
          buttons: readonly { text: string; onPress?: () => void }[],
        ) => {
          const index = options.answer ?? buttons.length - 1;
          buttons[index]?.onPress?.();
        },
        list: (
          _title: string,
          _items: readonly string[],
          _cancel: string,
          onResult: (index: number | null) => void,
        ) => onResult(options.answer ?? null),
      },
    },
  ];
  return { create, openLink, providers };
}

test('pide cliente e ítems antes de crear', async () => {
  const { create, providers } = setup();
  await render(OrderForm, { providers });

  await userEvent.setup().press(screen.getByTestId('order-form-save'));

  expect(await screen.findByText('Elige un cliente o escribe el nombre')).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});

test('selector de productos inline: tocar un producto lo agrega con su comisión y su total', async () => {
  const { providers } = setup();
  await render(OrderForm, { providers });

  const user = userEvent.setup();
  expect(screen.queryByText('Agregar productos')).toBeNull();
  await user.press(await screen.findByTestId('product-picker-p1'));

  expect(await screen.findByText('Comisión: $1.25 · Línea: $12.50')).toBeTruthy();
  expect(screen.getByText('Ya agregado')).toBeTruthy();
});

test('el selector de proveedor filtra los productos por ese proveedor', async () => {
  const { providers } = setup({
    products: [row, rowWithSupplier],
    suppliers: [supplier, { id: 'sup9', name: 'Sin Productos' }],
  });
  await render(OrderForm, { providers });

  const user = userEvent.setup();
  await screen.findByTestId('product-picker-p2');
  // Solo aparecen proveedores con productos en el catálogo.
  expect(screen.queryByTestId('product-picker-supplier-sup9')).toBeNull();
  await user.press(screen.getByTestId('product-picker-supplier-sup1'));

  expect(screen.queryByTestId('product-picker-p1')).toBeNull();
  expect(screen.getByTestId('product-picker-p2')).toBeTruthy();
});

test('elige un cliente en el selector simple', async () => {
  const { providers } = setup({ customers: [customer], answer: 0 });
  await render(OrderForm, { providers });

  await userEvent.setup().press(screen.getByTestId('order-customer'));

  expect(await screen.findByText('Ana')).toBeTruthy();
});

test('crea un cliente desde el selector y lo deja elegido', async () => {
  const { providers } = setup({ answer: 1 });
  await render(OrderForm, { providers });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('order-customer'));
  await user.type(await screen.findByTestId('customer-name'), 'Nuevo');
  await user.press(screen.getByTestId('customer-form-save'));

  expect(await screen.findByText('Nuevo')).toBeTruthy();
});

test('crea el pedido con el cliente elegido y el producto', async () => {
  const { create, providers } = setup({ customers: [customer], answer: 0 });
  await render(OrderForm, { providers });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('order-customer'));
  await user.press(await screen.findByTestId('product-picker-p1'));
  await user.press(screen.getByTestId('order-form-save'));

  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({
      customerId: 'c1',
      customerName: 'Ana',
      items: [expect.objectContaining({ productId: 'p1', productName: 'Camiseta', quantity: 1 })],
    }),
  );
});

test('carga el vale del proveedor en un textarea editable y abre WhatsApp al crear', async () => {
  const { openLink, providers } = setup({
    customers: [customer],
    answer: 0,
    products: [row, rowWithSupplier],
    suppliers: [supplier],
  });
  await render(OrderForm, { providers });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('order-customer'));
  await user.press(await screen.findByTestId('product-picker-p2'));
  await user.press(screen.getByTestId('order-vale-open'));

  const text = await screen.findByTestId('vale-text-0');
  expect(await screen.findByText('Se enviará: Recogida')).toBeTruthy();
  // Relleno automático con los datos del pedido.
  expect(
    screen.getByDisplayValue(
      'VALE para Ana\nProducto: Nevera\nPrecio nuestro: 8 USD\nTotal: 20 USD',
    ),
  ).toBeTruthy();

  await user.type(text, ' — editado');
  await user.press(screen.getByTestId('vale-save'));

  expect(
    await screen.findByText(
      'Vale listo para +53 5555-1111: Recogida. Se abrirá WhatsApp al crear el pedido.',
    ),
  ).toBeTruthy();

  await user.press(screen.getByTestId('order-form-save'));

  expect(openLink).toHaveBeenCalledTimes(1);
  const url = openLink.mock.calls[0][0] as string;
  expect(url.startsWith('https://wa.me/5355551111?text=')).toBe(true);
  expect(decodeURIComponent(url.split('text=')[1])).toBe(
    'VALE para Ana\nProducto: Nevera\nPrecio nuestro: 8 USD\nTotal: 20 USD — editado',
  );
});

test('proveedor sin teléfono: avisa en el vale y no guarda', async () => {
  const { providers } = setup({
    customers: [customer],
    answer: 0,
    products: [rowWithSupplier],
    suppliers: [supplierNoPhone],
  });
  await render(OrderForm, { providers });

  const user = userEvent.setup();
  await user.press(screen.getByTestId('order-customer'));
  await user.press(await screen.findByTestId('product-picker-p2'));
  await user.press(screen.getByTestId('order-vale-open'));

  expect(
    await screen.findByText(/El proveedor no tiene teléfono guardado/),
  ).toBeTruthy();
  expect(screen.queryByTestId('vale-text-0')).toBeNull();
});

test('el selector pinta los productos por páginas con Mostrar más', async () => {
  const many = Array.from({ length: 35 }, (_, i) => ({
    ...row,
    id: `p${i + 1}`,
    sku: `SKU-${i + 1}`,
    name: `Producto ${String(i + 1).padStart(2, '0')}`,
  }));
  const { providers } = setup({ products: many });
  await render(OrderForm, { providers });

  await screen.findByTestId('product-picker-p1');
  expect(screen.queryByTestId('product-picker-p31')).toBeNull();
  await userEvent.setup().press(screen.getByTestId('product-picker-more'));

  expect(await screen.findByTestId('product-picker-p31')).toBeTruthy();
});

test('sin productos con proveedor, el botón de vale no abre el diálogo', async () => {
  const { providers } = setup({ customers: [customer] });
  await render(OrderForm, { providers });

  const user = userEvent.setup();
  await user.press(await screen.findByTestId('product-picker-p1'));
  await user.press(screen.getByTestId('order-vale-open'));

  expect(
    await screen.findByText('Elige primero un producto con proveedor para cargar su vale.'),
  ).toBeTruthy();
  expect(screen.queryByTestId('vale-save')).toBeNull();
});
