/**
 * Modelo de pedido e items, y mapeo puro snake_case (Postgres) ↔ camelCase.
 * Copia reducida de la web: la app móvil solo lee pedidos y cambia su estado.
 */

export type OrderStatus =
  | 'pending'
  | 'sent_to_supplier'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export interface Order {
  id: string;
  customerId?: string;
  /** Nombre guardado en el pedido: sobrevive al borrado del cliente. */
  customerName: string;
  customerPhone?: string;
  channelId?: string;
  status: OrderStatus;
  notes?: string;
  subtotal: number;
  commissionTotal: number;
  total: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId?: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  commissionAmount: number;
  createdAt: string;
}

export interface OrderWithItems extends Order {
  items: OrderItem[];
}

/** Fila cruda de `orders`. */
export interface OrderRow {
  id: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone?: string | null;
  channel_id: string | null;
  status: OrderStatus;
  notes: string | null;
  subtotal: number | string;
  commission_total: number | string;
  total: number | string;
  created_at: string;
  updated_at: string;
}

/** Fila cruda de `order_items`. */
export interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  unit_price: number | string;
  quantity: number;
  commission_amount: number | string;
  created_at: string;
}

/** Fila cruda de `customers` (réplica offline). */
export interface CustomerRow {
  id: string;
  name: string;
  phone: string | null;
  email?: string | null;
  created_at: string;
  updated_at: string;
}

function orUndefined(value: string | null | undefined): string | undefined {
  return value === null || value === '' || value === undefined ? undefined : value;
}

export function mapOrder(row: OrderRow): Order {
  return {
    id: row.id,
    customerId: orUndefined(row.customer_id),
    customerName: row.customer_name,
    customerPhone: orUndefined(row.customer_phone),
    channelId: orUndefined(row.channel_id),
    status: row.status,
    notes: orUndefined(row.notes),
    subtotal: Number(row.subtotal),
    commissionTotal: Number(row.commission_total),
    total: Number(row.total),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapOrderItem(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    productId: orUndefined(row.product_id),
    productName: row.product_name,
    unitPrice: Number(row.unit_price),
    quantity: row.quantity,
    commissionAmount: Number(row.commission_amount),
    createdAt: row.created_at,
  };
}

/** Total de una línea: precio por cantidad, sin comisión. */
export function lineTotal(item: Pick<OrderItem, 'unitPrice' | 'quantity'>): number {
  return item.unitPrice * item.quantity;
}

/** Fecha corta dd/mm/aaaa para las listas. */
export function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
}
