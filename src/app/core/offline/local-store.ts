import type { CustomerRow, OrderItemRow, OrderRow, OrderStatus } from '../models/order.model.ts';
import type { ProductRow } from '../models/product.model.ts';
import type { Scammer } from '../models/scammer.model.ts';
import type { WholesaleOffer } from '../models/wholesale.model.ts';

/** Cambio hecho sin red, pendiente de enviar a Supabase. */
export interface PendingMutation {
  id: number;
  kind: 'order_status';
  data: { orderId: string; status: OrderStatus };
  createdAt: string;
  tries: number;
}

/** Puerto del almacén local. La app usa SQLite; los tests usan un doble. */
export interface LocalStore {
  init(): Promise<void>;
  lastSync(): Promise<string | null>;
  setLastSync(iso: string): Promise<void>;

  putProducts(rows: ProductRow[]): Promise<void>;
  getProducts(): Promise<ProductRow[]>;
  getProduct(id: string): Promise<ProductRow | null>;

  putOrders(rows: OrderRow[]): Promise<void>;
  getOrders(): Promise<OrderRow[]>;
  getOrder(id: string): Promise<OrderRow | null>;
  updateOrderStatus(id: string, status: OrderStatus, updatedAt: string): Promise<void>;

  putOrderItems(rows: OrderItemRow[]): Promise<void>;
  getOrderItems(orderId: string): Promise<OrderItemRow[]>;

  putCustomers(rows: CustomerRow[]): Promise<void>;
  getCustomers(): Promise<CustomerRow[]>;

  putWholesaleOffers(rows: WholesaleOffer[]): Promise<void>;
  getWholesaleOffers(): Promise<WholesaleOffer[]>;
  getWholesaleOffer(id: string): Promise<WholesaleOffer | null>;

  putScammers(rows: Scammer[]): Promise<void>;
  getScammers(): Promise<Scammer[]>;

  enqueue(
    kind: PendingMutation['kind'],
    data: PendingMutation['data'],
    createdAt: string,
  ): Promise<void>;
  pendingMutations(): Promise<PendingMutation[]>;
  removeMutation(id: number): Promise<void>;
  bumpTries(id: number): Promise<void>;
}
