import { beforeEach, expect, test, vi } from 'vitest';
import { namedCachedImage } from './image-cache.ts';

const fs = vi.hoisted(() => ({
  cacheDirectory: 'file:///cache/',
  getInfoAsync: vi.fn(),
  makeDirectoryAsync: vi.fn(async () => undefined),
  copyAsync: vi.fn(async () => undefined),
  downloadAsync: vi.fn(),
}));

vi.mock('expo-file-system/legacy', () => fs);

beforeEach(() => {
  vi.clearAllMocks();
  fs.getInfoAsync.mockResolvedValue({ exists: false });
});

test('reutiliza el archivo nombrado si ya existe', async () => {
  const target = 'file:///cache/product-images/named/p1_foto.jpg/ABC-1.jpg';
  fs.getInfoAsync.mockResolvedValueOnce({ exists: true });

  const uri = await namedCachedImage('p1/foto.jpg', 'https://s1', 'ABC-1.jpg');

  expect(uri).toBe(target);
  expect(fs.copyAsync).not.toHaveBeenCalled();
  expect(fs.downloadAsync).not.toHaveBeenCalled();
});

test('copia la caché local con el nombre final', async () => {
  const target = 'file:///cache/product-images/named/p1_foto.jpg/ABC-1.jpg';
  fs.getInfoAsync
    .mockResolvedValueOnce({ exists: false })
    .mockResolvedValueOnce({ exists: true });

  const uri = await namedCachedImage('p1/foto.jpg', 'https://s1', 'ABC-1.jpg');

  const dir = 'file:///cache/product-images/named/p1_foto.jpg/';
  expect(fs.makeDirectoryAsync).toHaveBeenCalledWith(dir, { intermediates: true });
  expect(fs.copyAsync).toHaveBeenCalledWith({
    from: 'file:///cache/product-images/p1_foto.jpg',
    to: target,
  });
  expect(fs.downloadAsync).not.toHaveBeenCalled();
  expect(uri).toBe(target);
});

test('descarga la URL firmada si no hay caché', async () => {
  fs.downloadAsync.mockResolvedValue({ uri: 'file:///descarga/ABC-1.jpg' });

  const uri = await namedCachedImage('p1/foto.jpg', 'https://s1', 'ABC-1.jpg');

  expect(fs.downloadAsync).toHaveBeenCalledWith(
    'https://s1',
    'file:///cache/product-images/named/p1_foto.jpg/ABC-1.jpg',
  );
  expect(uri).toBe('file:///descarga/ABC-1.jpg');
});

test('sin caché ni URL devuelve null', async () => {
  const uri = await namedCachedImage('p1/foto.jpg', null, 'ABC-1.jpg');

  expect(uri).toBeNull();
  expect(fs.downloadAsync).not.toHaveBeenCalled();
});

test('una ruta hostil no se sale de la carpeta de caché', async () => {
  fs.downloadAsync.mockResolvedValue({ uri: 'file:///cache/ok' });

  await namedCachedImage('..', 'https://s1', 'X-1.jpg');

  const target = fs.downloadAsync.mock.calls[0]?.[1];
  expect(target).toBe('file:///cache/product-images/named/_/X-1.jpg');
});
