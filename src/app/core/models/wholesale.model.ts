/**
 * Modelo de ofertas mayoristas para la app móvil (solo lectura).
 * Copia reducida de la web: oferta, escalones de precio y de comisión.
 */

export type Currency = 'USD' | 'CUP';
export type WholesaleOfferKind = 'normal' | 'import';
export type WholesaleOfferStatus = 'active' | 'paused';
export type WholesaleCommissionType =
  | 'percent'
  | 'per_unit'
  | 'fixed_min_purchase'
  | 'fixed_per_container';
export type CommissionUnitBasis = 'article' | 'package';

export const WHOLESALE_OFFER_KIND_LABELS: Record<WholesaleOfferKind, string> = {
  normal: 'Normal',
  import: 'Importación',
};

export const WHOLESALE_OFFER_STATUS_LABELS: Record<WholesaleOfferStatus, string> = {
  active: 'Activa',
  paused: 'Pausada',
};

export interface PriceTier {
  minQuantity: number;
  /** Límite superior inclusivo; ausente = escalón abierto. */
  maxQuantity?: number;
  priceUsd?: number;
  priceCup?: number;
}

export interface CommissionTier {
  minQuantity: number;
  maxQuantity?: number;
  blockSize: number;
  amount: number;
}

export interface WholesaleOffer {
  id: string;
  supplierId: string;
  supplierName?: string;
  kind: WholesaleOfferKind;
  name: string;
  description?: string;
  images: string[];
  notes?: string;
  status: WholesaleOfferStatus;
  packageUnit?: string;
  unitsPerPackage?: number;
  baseUnit?: string;
  priceTiers: PriceTier[];
  commissionTiers: CommissionTier[];
  containerPriceUsd?: number;
  containerPriceCup?: number;
  commissionType: WholesaleCommissionType;
  commissionPercent?: number;
  commissionUnitBasis?: CommissionUnitBasis;
  commissionFixedAmount?: number;
  commissionCurrency?: Currency;
  createdAt: string;
  updatedAt: string;
}

/** Fila cruda de `wholesale_offers` con el nombre del proveedor. */
export interface WholesaleOfferRow {
  id: string;
  supplier_id: string;
  kind: string;
  name: string;
  description: string | null;
  images: string[] | null;
  notes: string | null;
  status: string;
  package_unit: string | null;
  units_per_package: number | null;
  base_unit: string | null;
  container_price_usd: number | string | null;
  container_price_cup: number | string | null;
  commission_type: string;
  commission_percent: number | string | null;
  commission_unit_basis: string | null;
  commission_fixed_amount: number | string | null;
  commission_currency: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  supplier?: { name: string | null } | { name: string | null }[] | null;
}

export interface WholesalePriceTierRow {
  id: string;
  offer_id: string;
  min_quantity: number;
  max_quantity: number | null;
  price_usd: number | string | null;
  price_cup: number | string | null;
}

export interface WholesaleCommissionTierRow {
  id: string;
  offer_id: string;
  min_quantity: number;
  max_quantity: number | null;
  block_size: number;
  amount: number | string;
}

function orUndefined(value: string | null): string | undefined {
  return value === null || value === '' ? undefined : value;
}

function numberOrUndefined(value: number | string | null | undefined): number | undefined {
  return value === null || value === undefined ? undefined : Number(value);
}

function firstSupplierName(
  supplier: WholesaleOfferRow['supplier'],
): string | undefined {
  const value = Array.isArray(supplier) ? supplier[0] : supplier;
  return value?.name ?? undefined;
}

/** Oferta lista para mostrar, con sus escalones. Función pura. */
export function mapWholesaleOffer(
  row: WholesaleOfferRow,
  priceTierRows: WholesalePriceTierRow[] = [],
  commissionTierRows: WholesaleCommissionTierRow[] = [],
): WholesaleOffer {
  return {
    id: row.id,
    supplierId: row.supplier_id,
    supplierName: firstSupplierName(row.supplier),
    kind: row.kind === 'import' ? 'import' : 'normal',
    name: row.name,
    description: orUndefined(row.description),
    images: row.images ?? [],
    notes: orUndefined(row.notes),
    status: row.status === 'paused' ? 'paused' : 'active',
    packageUnit: orUndefined(row.package_unit),
    unitsPerPackage: row.units_per_package ?? undefined,
    baseUnit: orUndefined(row.base_unit),
    priceTiers: priceTierRows.map((tier) => ({
      minQuantity: tier.min_quantity,
      maxQuantity: tier.max_quantity ?? undefined,
      priceUsd: numberOrUndefined(tier.price_usd),
      priceCup: numberOrUndefined(tier.price_cup),
    })),
    commissionTiers: commissionTierRows.map((tier) => ({
      minQuantity: tier.min_quantity,
      maxQuantity: tier.max_quantity ?? undefined,
      blockSize: tier.block_size,
      amount: Number(tier.amount),
    })),
    containerPriceUsd: numberOrUndefined(row.container_price_usd),
    containerPriceCup: numberOrUndefined(row.container_price_cup),
    commissionType: row.commission_type as WholesaleCommissionType,
    commissionPercent: numberOrUndefined(row.commission_percent),
    commissionUnitBasis:
      row.commission_unit_basis === 'article' || row.commission_unit_basis === 'package'
        ? row.commission_unit_basis
        : undefined,
    commissionFixedAmount: numberOrUndefined(row.commission_fixed_amount),
    commissionCurrency:
      row.commission_currency === 'USD' || row.commission_currency === 'CUP'
        ? row.commission_currency
        : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
