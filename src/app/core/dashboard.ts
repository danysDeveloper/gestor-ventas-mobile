/**
 * Cálculo del resumen del Inicio. Función pura: recibe lo que ya está en el
 * teléfono (réplica local) y no consulta nada.
 */
import type { Order } from './models/order.model.ts';
import type { Product } from './models/product.model.ts';
import type { Scammer } from './models/scammer.model.ts';
import type { WholesaleOffer } from './models/wholesale.model.ts';

/** Un producto con este stock o menos pide reposición. */
export const LOW_STOCK_LIMIT = 5;

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export interface DashboardSummary {
  /** Nombre del mes que se está resumiendo, en minúsculas. */
  monthLabel: string;
  /** Suma de los pedidos del mes, sin cancelados ni devueltos. */
  salesMonth: number;
  /** Pedidos del mes (todos los estados). */
  ordersMonth: number;
  /** Comisión de los pedidos del mes, sin cancelados ni devueltos. */
  commissionsMonth: number;
  /** Ofertas mayoristas activas. */
  activeOffers: number;
  /** Pedidos pendientes de cualquier fecha. */
  pendingOrders: number;
  /** Reportes de estafa con fecha del mes en curso. */
  scammerReportsMonth: number;
  /** Productos publicados o pausados con stock bajo. */
  lowStock: Product[];
  /** Los tres pedidos más recientes. */
  recentOrders: Order[];
}

function isSameMonth(iso: string, now: Date): boolean {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
}

/** Un pedido cancelado o devuelto no suma dinero. */
function countsMoney(order: Order): boolean {
  return order.status !== 'cancelled' && order.status !== 'returned';
}

/** Resumen del Inicio a partir de la réplica local. */
export function summarize(
  orders: readonly Order[],
  products: readonly Product[],
  offers: readonly WholesaleOffer[],
  scammers: readonly Scammer[],
  now = new Date(),
): DashboardSummary {
  const monthOrders = orders.filter((order) => isSameMonth(order.createdAt, now));
  const moneyOrders = monthOrders.filter(countsMoney);

  const lowStock = products
    .filter(
      (product) =>
        product.status !== 'draft' &&
        product.stock !== undefined &&
        product.stock <= LOW_STOCK_LIMIT,
    )
    .sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0))
    .slice(0, 5);

  const recentOrders = [...orders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);

  const year = now.getFullYear();
  const month = now.getMonth();
  const watermark = `${year}-${String(month + 1).padStart(2, '0')}`;

  return {
    monthLabel: MONTHS[month] ?? '',
    salesMonth: moneyOrders.reduce((sum, order) => sum + order.total, 0),
    ordersMonth: monthOrders.length,
    commissionsMonth: moneyOrders.reduce((sum, order) => sum + order.commissionTotal, 0),
    activeOffers: offers.filter((offer) => offer.status === 'active').length,
    pendingOrders: orders.filter((order) => order.status === 'pending').length,
    scammerReportsMonth: scammers.filter((report) => report.reportedAt.startsWith(watermark))
      .length,
    lowStock,
    recentOrders,
  };
}
