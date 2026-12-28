/**
 * Comisiones de solo lectura: modelo y agregados puros.
 * Copia reducida de la web (pedidos, ventas mayoristas y reservas de importación).
 */
import { normalizeCurrency, roundMoney, type Currency } from '../currency.ts';

export type CommissionStatus = 'pending' | 'settled';
export type CommissionSource = 'order' | 'wholesale' | 'import';

export const COMMISSION_STATUS_LABELS: Record<CommissionStatus, string> = {
  pending: 'Pendiente',
  settled: 'Cobrada',
};

export const COMMISSION_SOURCE_LABELS: Record<CommissionSource, string> = {
  order: 'Pedido',
  wholesale: 'Mayorista',
  import: 'Importación',
};

/** Fila cruda de `commissions`, con los embeds del negocio de origen. */
export interface CommissionRow {
  id: string;
  amount: number | string;
  status: CommissionStatus;
  settled_at: string | null;
  created_at: string;
  order_id?: string | null;
  order_item_id?: string | null;
  wholesale_order_id?: string | null;
  import_reservation_id?: string | null;
  source?: string | null;
  currency?: string | null;
}

interface BusinessRow {
  customer_name?: string | null;
  status?: string | null;
  created_at?: string | null;
}

interface ItemRow {
  product_name?: string | null;
  offer_name?: string | null;
}

/** Fila con los embeds de PostgREST, que pueden llegar como objeto o lista. */
export interface CommissionJoinRow extends CommissionRow {
  order?: BusinessRow | BusinessRow[] | null;
  wholesale_order?: BusinessRow | BusinessRow[] | null;
  reservation?: BusinessRow | BusinessRow[] | null;
  item?: ItemRow | ItemRow[] | null;
  wholesale_item?: ItemRow | ItemRow[] | null;
}

/** Comisión con lo que la lista necesita mostrar. */
export interface CommissionEntry {
  id: string;
  amount: number;
  currency: Currency;
  status: CommissionStatus;
  source: CommissionSource;
  createdAt: string;
  settledAt?: string;
  productName?: string;
  customerName?: string;
  businessStatus?: string;
  referenceId: string;
}

function first<T>(value: T | T[] | null | undefined): T | undefined {
  return Array.isArray(value) ? value[0] : (value ?? undefined);
}

function source(value: unknown): CommissionSource {
  return value === 'wholesale' || value === 'import' ? value : 'order';
}

function text(value: string | null | undefined): string | undefined {
  return value === null || value === '' || value === undefined ? undefined : value;
}

/** Mapeo puro de la fila joineada a la entrada de la lista. */
export function mapCommissionEntry(row: CommissionJoinRow): CommissionEntry {
  const order = first(row.order);
  const wholesaleOrder = first(row.wholesale_order);
  const reservation = first(row.reservation);
  const item = first(row.item);
  const wholesaleItem = first(row.wholesale_item);
  const business = order ?? wholesaleOrder ?? reservation;
  const commissionSource = source(row.source);

  return {
    id: row.id,
    amount: Number(row.amount),
    currency: normalizeCurrency(row.currency),
    status: row.status === 'settled' ? 'settled' : 'pending',
    source: commissionSource,
    createdAt: row.created_at,
    settledAt: text(row.settled_at),
    productName: text(item?.product_name ?? wholesaleItem?.offer_name),
    customerName: text(business?.customer_name),
    businessStatus: text(business?.status),
    referenceId:
      text(row.order_id) ??
      text(row.wholesale_order_id) ??
      text(row.import_reservation_id) ??
      row.id,
  };
}

/**
 * true si la comisión pertenece a un negocio cancelado o devuelto: no es
 * cobrable y no entra en las sumas.
 */
export function isCommissionExcluded(entry: CommissionEntry): boolean {
  if (entry.source === 'import') return entry.businessStatus === 'cancelled';
  return entry.businessStatus === 'cancelled' || entry.businessStatus === 'returned';
}

export interface CommissionTotals {
  pending: number;
  settled: number;
}

export type CommissionSummary = Record<Currency, CommissionTotals>;

/** Suma por moneda y estado. Nunca mezcla USD con CUP. */
export function summarizeCommissions(entries: readonly CommissionEntry[]): CommissionSummary {
  const summary: CommissionSummary = {
    USD: { pending: 0, settled: 0 },
    CUP: { pending: 0, settled: 0 },
  };
  for (const entry of entries) {
    const totals = summary[entry.currency];
    if (entry.status === 'settled') totals.settled += entry.amount;
    else totals.pending += entry.amount;
  }
  for (const currency of ['USD', 'CUP'] as Currency[]) {
    summary[currency] = {
      pending: roundMoney(summary[currency].pending),
      settled: roundMoney(summary[currency].settled),
    };
  }
  return summary;
}
