/**
 * Textos de precios y comisiones de ofertas mayoristas.
 * Mismo formato que la web; funciones puras, con tests.
 */
import type { Currency, WholesaleOffer } from './models/wholesale.model.ts';

/** «0.85 USD» (dos decimales) o «10 000 CUP» (sin ceros de más). */
export function amountText(value: number, currency: Currency): string {
  if (currency === 'USD') return `${value.toFixed(2)} USD`;
  const text = value
    .toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
    .replace(/,/g, ' ');
  return `${text} CUP`;
}

/** Cantidad con separador de miles: «1 000». */
export function quantityText(value: number): string {
  return value.toLocaleString('en-US').replace(/,/g, ' ');
}

/** «De 50 a 100» o «De 101 en adelante». */
export function rangeText(tier: { minQuantity: number; maxQuantity?: number }): string {
  const min = quantityText(tier.minQuantity);
  return tier.maxQuantity === undefined
    ? `De ${min} en adelante`
    : `De ${min} a ${quantityText(tier.maxQuantity)}`;
}

/** Comisión por bloques del escalón que empieza en `minQuantity`. */
function blockCommissionText(offer: WholesaleOffer, minQuantity: number): string | undefined {
  if (offer.commissionType !== 'fixed_min_purchase') return undefined;
  const tier = offer.commissionTiers.find((item) => item.minQuantity === minQuantity);
  if (!tier) return undefined;
  return amountText(tier.amount, offer.commissionCurrency ?? 'USD');
}

/**
 * Una línea por escalón: «0.85 USD / 10 000 CUP - De 50 a 100».
 * La comisión por compra mínima va en la línea de su escalón.
 */
export function priceLines(offer: WholesaleOffer): string[] {
  if (offer.kind === 'import') {
    const prices: string[] = [];
    if (offer.containerPriceUsd !== undefined) {
      prices.push(amountText(offer.containerPriceUsd, 'USD'));
    }
    if (offer.containerPriceCup !== undefined) {
      prices.push(amountText(offer.containerPriceCup, 'CUP'));
    }
    return [prices.length > 0 ? `${prices.join(' / ')} - Contenedor` : '—'];
  }

  const lines = offer.priceTiers.map((tier) => {
    const prices: string[] = [];
    if (tier.priceUsd !== undefined) prices.push(amountText(tier.priceUsd, 'USD'));
    if (tier.priceCup !== undefined) prices.push(amountText(tier.priceCup, 'CUP'));
    const block = blockCommissionText(offer, tier.minQuantity);
    if (block) prices.push(block);
    return `${prices.length > 0 ? prices.join(' / ') : '—'} - ${rangeText(tier)}`;
  });
  return lines.length > 0 ? lines : ['—'];
}

/** Comisión en una línea: «Comisión 10%». Los bloques van con su precio. */
export function commissionText(offer: WholesaleOffer): string {
  const currency = offer.commissionCurrency ?? 'USD';
  switch (offer.commissionType) {
    case 'percent':
      return `Comisión ${offer.commissionPercent ?? 0}%`;
    case 'per_unit': {
      const basis = offer.commissionUnitBasis === 'package' ? 'empaque' : 'artículo';
      return `Comisión ${amountText(offer.commissionFixedAmount ?? 0, currency)} por ${basis}`;
    }
    case 'fixed_per_container':
      return `Comisión ${amountText(offer.commissionFixedAmount ?? 0, currency)} por contenedor`;
    default:
      return '';
  }
}
