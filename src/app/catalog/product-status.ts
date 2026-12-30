import type { Dialogs } from '@ng-native/device';
import { STATUS_LABELS, type Product, type ProductStatus } from '../core/models/product.model.ts';
import type { PillTone } from '../ui/status-pill.ts';

/** Estados de producto en el orden de la web. */
export const PRODUCT_STATUSES: readonly ProductStatus[] = ['draft', 'published', 'paused'];

/** Tono de la píldora: Publicado verde, Borrador rojo, Pausado azul. */
export function productStatusTone(status: ProductStatus): PillTone {
  switch (status) {
    case 'published':
      return 'success';
    case 'draft':
      return 'danger';
    case 'paused':
      return 'info';
  }
}

/**
 * Pregunta el estado nuevo con el diálogo nativo (Borrador, Publicado, Pausado
 * y Cancelar). Devuelve el estado elegido, o `null` si se cancela, se cierra o
 * se elige el estado actual.
 */
export async function chooseProductStatus(
  dialogs: Pick<Dialogs, 'choose'>,
  product: Pick<Product, 'name' | 'status'>,
): Promise<ProductStatus | null> {
  const index = await dialogs.choose(`Cambiar estado de ${product.name}`, [
    ...PRODUCT_STATUSES.map((status) => ({ label: STATUS_LABELS[status] })),
    { label: 'Cancelar', style: 'cancel' as const },
  ]);
  if (index === null) return null;

  const next = PRODUCT_STATUSES[index] as ProductStatus | undefined;
  if (!next || next === product.status) return null;
  return next;
}
