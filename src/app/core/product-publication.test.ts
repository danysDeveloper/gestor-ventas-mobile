import { expect, test } from 'vitest';
import {
  buildProductPublication,
  formatPublicationPrice,
  publicationImageFileName,
} from './product-publication.ts';

test('formatPublicationPrice: entero sin decimales y con centavos a 2', () => {
  expect(formatPublicationPrice(1450)).toBe('1450');
  expect(formatPublicationPrice(1450.5)).toBe('1450.50');
});

test('buildProductPublication construye los campos del anuncio', () => {
  expect(buildProductPublication({ name: 'Camiseta', price: 1450, description: undefined })).toEqual(
    { title: 'Camiseta', price: '1450', description: '' },
  );
  expect(buildProductPublication({ name: 'Gorra', price: 12.5, description: 'Algodón' })).toEqual(
    { title: 'Gorra', price: '12.50', description: 'Algodón' },
  );
});

test('publicationImageFileName sanea el SKU y la extensión', () => {
  expect(publicationImageFileName('ABC/01', 'p1/foto.JPG', 0)).toBe('ABC-01-1.jpg');
  expect(publicationImageFileName('', 'p1/foto.png', 1)).toBe('producto-2.png');
  expect(publicationImageFileName('---', 'p1/sin-extension', 0)).toBe('producto-1.jpg');
  expect(publicationImageFileName('SKU', 'p1/foto.jpeg2000', 0)).toBe('SKU-1.jpg');
});
