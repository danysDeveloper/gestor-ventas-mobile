import type { FollowUp } from '../models/follow-up.model.ts';
import type { CustomerRow, OrderItemRow, OrderRow, OrderStatus } from '../models/order.model.ts';
import type { ProductRow, ProductStatus } from '../models/product.model.ts';
import type { Scammer } from '../models/scammer.model.ts';
import type { WholesaleOffer } from '../models/wholesale.model.ts';

/** Cambio hecho sin red, pendiente de enviar a Supabase. */
export type PendingMutation =
  | {
      id: number;
      kind: 'order_status';
      data: { orderId: string; status: OrderStatus };
      createdAt: string;
      tries: number;
    }
  | {
      id: number;
      kind: 'product_status';
      data: { productId: string; status: ProductStatus };
      createdAt: string;
      tries: number;
    };

/** Cambio nuevo para la cola: el almacén añade `id`, la fecha y los intentos. */
export type PendingMutationInput =
  | { kind: 'order_status'; data: { orderId: string; status: OrderStatus } }
  | { kind: 'product_status'; data: { productId: string; status: ProductStatus } };

/** Puerto del almacén local. La app usa SQLite; los tests usan un doble. */
export interface LocalStore {
  init(): Promise<void>;
  lastSync(): Promise<string | null>;
  setLastSync(iso: string): Promise<void>;

  putProducts(rows: ProductRow[]): Promise<void>;
  getProducts(): Promise<ProductRow[]>;
  getProduct(id: string): Promise<ProductRow | null>;
  updateProductStatus(id: string, status: ProductStatus, updatedAt: string): Promise<void>;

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

  putFollowUps(rows: FollowUp[]): Promise<void>;
  getFollowUps(): Promise<FollowUp[]>;

  enqueue(input: PendingMutationInput, createdAt: string): Promise<void>;
  pendingMutations(): Promise<PendingMutation[]>;
  removeMutation(id: number): Promise<void>;
  bumpTries(id: number): Promise<void>;
}
