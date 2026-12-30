import { expect, test } from 'vitest';
import {
  buildValesWhatsappUrl,
  buildWhatsappUrl,
  formatValeMoney,
  normalizeSupplierVales,
  normalizeWhatsappPhone,
  renderValeTemplate,
} from './vale.ts';

test('renderValeTemplate sustituye variables conocidas y deja las desconocidas', () => {
  const text = renderValeTemplate(
    'Hola {{ cliente_nombre }}: {{producto}} x{{cantidad}} {{raro}}',
    { cliente_nombre: 'Ana', producto: 'TV', cantidad: '2' } as Record<string, string>,
  );
  expect(text).toBe('Hola Ana: TV x{{cantidad}} {{raro}}');
});

test('renderValeTemplate recorta espacios y acepta claves vacías', () => {
  expect(renderValeTemplate('  Vale de {{cliente_nombre}}  ', { cliente_nombre: '' })).toBe(
    'Vale de',
  );
});

test('normalizeSupplierVales descarta entradas inválidas o incompletas', () => {
  expect(
    normalizeSupplierVales([
      { title: ' Recogida ', template: ' Texto ' },
      { title: '', template: 'Texto' },
      { title: 'Sin texto', template: '  ' },
      null,
      'x',
      { title: 'Otro', template: 'T' },
    ]),
  ).toEqual([
    { title: 'Recogida', template: 'Texto' },
    { title: 'Otro', template: 'T' },
  ]);
  expect(normalizeSupplierVales(undefined)).toEqual([]);
});

test('formatValeMoney usa entero sin decimales y con dos decimales si no', () => {
  expect(formatValeMoney(350)).toBe('350 USD');
  expect(formatValeMoney(10.5)).toBe('10.50 USD');
});

test('normalizeWhatsappPhone deja solo dígitos', () => {
  expect(normalizeWhatsappPhone('+53 5555-1111')).toBe('5355551111');
});

test('buildWhatsappUrl codifica el texto y devuelve null si falta algo', () => {
  expect(buildWhatsappUrl('+53 5555-1111', 'Hola mundo')).toBe(
    'https://wa.me/5355551111?text=Hola%20mundo',
  );
  expect(buildWhatsappUrl('', 'Hola')).toBeNull();
  expect(buildWhatsappUrl('+53 5555-1111', '   ')).toBeNull();
});

test('buildValesWhatsappUrl une los vales no vacíos con una línea en blanco', () => {
  expect(buildValesWhatsappUrl('+53 5555-1111', ['Uno', '  ', 'Dos'])).toBe(
    `https://wa.me/5355551111?text=${encodeURIComponent('Uno\n\nDos')}`,
  );
  expect(buildValesWhatsappUrl('+53 5555-1111', ['  '])).toBeNull();
});
