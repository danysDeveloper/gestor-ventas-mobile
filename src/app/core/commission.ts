/**
 * Comisión de una línea de pedido, igual que en la web. Función pura.
 */
import { roundMoney } from './currency.ts';
import type { CommissionType } from './models/product.model.ts';

/**
 * - `percent`: comisión = total de línea (unitPrice * qty) * value / 100
 * - `fixed`:   comisión = value * qty
 * Siempre redondeada a 2 decimales.
 */
export function calculateLineCommission(
  commission: { commissionType: CommissionType; commissionValue: number },
  unitPrice: number,
  quantity: number,
): number {
  if (commission.commissionType === 'percent') {
    const lineTotal = roundMoney(unitPrice * quantity);
    return roundMoney((lineTotal * commission.commissionValue) / 100);
  }
  return roundMoney(commission.commissionValue * quantity);
}
