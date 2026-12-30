import { expect, test } from 'vitest';
import { downloadImagesMessage } from './product-images.ts';

test('sin imágenes', () => {
  expect(downloadImagesMessage({ total: 0, saved: 0, failed: 0, permissionDenied: false })).toBe(
    'El producto no tiene imágenes',
  );
});

test('permiso rechazado gana sobre el resto', () => {
  expect(downloadImagesMessage({ total: 2, saved: 1, failed: 1, permissionDenied: true })).toBe(
    'No se pudo guardar en la galería. Revisa el permiso de fotos.',
  );
});

test('todas guardadas', () => {
  expect(downloadImagesMessage({ total: 1, saved: 1, failed: 0, permissionDenied: false })).toBe(
    'Imagen descargada',
  );
  expect(downloadImagesMessage({ total: 2, saved: 2, failed: 0, permissionDenied: false })).toBe(
    '2 imágenes descargadas',
  );
});

test('ninguna guardada', () => {
  expect(downloadImagesMessage({ total: 2, saved: 0, failed: 2, permissionDenied: false })).toBe(
    'No se pudieron descargar las imágenes',
  );
});

test('guardadas en parte', () => {
  expect(downloadImagesMessage({ total: 3, saved: 1, failed: 2, permissionDenied: false })).toBe(
    'Se descargaron 1 de 3 imágenes',
  );
});
