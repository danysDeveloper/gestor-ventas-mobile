/**
 * Monedas del sistema. Nunca se convierten entre sí: cada total se muestra
 * separado, como en la web.
 */
export type Currency = 'USD' | 'CUP';

export const CURRENCIES: readonly Currency[] = ['USD', 'CUP'];

/** Cualquier valor desconocido cuenta como USD, igual que en la web. */
export function normalizeCurrency(value: unknown): Currency {
  return value === 'CUP' ? 'CUP' : 'USD';
}

/** Redondeo a 2 decimales (numeric(12,2) en Postgres). */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** «1,234.50» con dos decimales. */
export function amountText(amount: number): string {
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** «USD 12.50», con el signo delante: «-USD 12.50». */
export function formatMoney(amount: number, currency: Currency): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}${currency} ${amountText(Math.abs(amount))}`;
}
