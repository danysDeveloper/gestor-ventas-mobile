import { expect, test, vi } from 'vitest';
import { PRODUCT_STATUSES, chooseProductStatus, productStatusTone } from './product-status.ts';

const product = { name: 'Camiseta', status: 'published' } as const;

test('PRODUCT_STATUSES en el orden de la web', () => {
  expect(PRODUCT_STATUSES).toEqual(['draft', 'published', 'paused']);
});

test('productStatusTone: Publicado verde, Borrador rojo, Pausado azul', () => {
  expect(productStatusTone('published')).toBe('success');
  expect(productStatusTone('draft')).toBe('danger');
  expect(productStatusTone('paused')).toBe('info');
});

test('chooseProductStatus devuelve el estado elegido', async () => {
  const choose = vi.fn().mockResolvedValueOnce(2);
  const next = await chooseProductStatus({ choose }, product);
  expect(next).toBe('paused');
  expect(choose).toHaveBeenCalledWith('Cambiar estado de Camiseta', [
    { label: 'Borrador' },
    { label: 'Publicado' },
    { label: 'Pausado' },
    { label: 'Cancelar', style: 'cancel' },
  ]);
});

test('cancelar, cerrar o elegir el estado actual no cambia nada', async () => {
  for (const answer of [3, null, 1]) {
    const choose = vi.fn().mockResolvedValueOnce(answer);
    expect(await chooseProductStatus({ choose }, product)).toBeNull();
  }
});
