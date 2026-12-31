import { Injectable } from '@angular/core';
import * as SQLite from 'expo-sqlite';
import type { FollowUp } from '../models/follow-up.model.ts';
import type { CustomerRow, OrderItemRow, OrderRow, OrderStatus } from '../models/order.model.ts';
import type { ProductRow, ProductStatus } from '../models/product.model.ts';
import type { Scammer } from '../models/scammer.model.ts';
import type { WholesaleOffer } from '../models/wholesale.model.ts';
import type { LocalStore, PendingMutation, PendingMutationInput } from './local-store.ts';

/** Nombres de tabla válidos: se usan en SQL, nunca vienen de fuera. */
type Table =
  | 'products'
  | 'orders'
  | 'order_items'
  | 'customers'
  | 'wholesale_offers'
  | 'scammers'
  | 'follow_ups';

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY, parent_id TEXT NOT NULL, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS order_items_parent ON order_items (parent_id);
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS mutations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS wholesale_offers (
  id TEXT PRIMARY KEY, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS scammers (
  id TEXT PRIMARY KEY, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS follow_ups (
  id TEXT PRIMARY KEY, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY, value TEXT NOT NULL
);
`;

/**
 * Réplica local en SQLite. Guarda cada fila como JSON y usa `updated_at`
 * para que la fila más nueva gane (S4.3).
 */
@Injectable({ providedIn: 'root' })
export class SqliteStore implements LocalStore {
  private opening: Promise<SQLite.SQLiteDatabase> | null = null;
  private db: SQLite.SQLiteDatabase | null = null;

  init(): Promise<void> {
    return this.database().then(() => undefined);
  }

  async lastSync(): Promise<string | null> {
    const row = await this.get<{ value: string }>(
      "SELECT value FROM meta WHERE key = 'last_sync'",
    );
    return row?.value ?? null;
  }

  async setLastSync(iso: string): Promise<void> {
    await this.run(
      "INSERT INTO meta (key, value) VALUES ('last_sync', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      iso,
    );
  }

  putProducts(rows: ProductRow[]): Promise<void> {
    return this.upsert('products', rows);
  }

  async getProducts(): Promise<ProductRow[]> {
    return this.readAll<ProductRow>('products');
  }

  async getProduct(id: string): Promise<ProductRow | null> {
    const raw = await this.get<{ data: string }>('SELECT data FROM products WHERE id = ?', id);
    return raw ? (JSON.parse(raw.data) as ProductRow) : null;
  }

  async updateProductStatus(
    id: string,
    status: ProductStatus,
    updatedAt: string,
  ): Promise<void> {
    const row = await this.getProduct(id);
    if (!row) return;
    await this.upsert('products', [{ ...row, status, updated_at: updatedAt }]);
  }

  putOrders(rows: OrderRow[]): Promise<void> {
    return this.upsert('orders', rows);
  }

  async getOrders(): Promise<OrderRow[]> {
    return this.readAll<OrderRow>('orders');
  }

  async getOrder(id: string): Promise<OrderRow | null> {
    const raw = await this.get<{ data: string }>('SELECT data FROM orders WHERE id = ?', id);
    return raw ? (JSON.parse(raw.data) as OrderRow) : null;
  }

  async updateOrderStatus(id: string, status: OrderStatus, updatedAt: string): Promise<void> {
    const row = await this.getOrder(id);
    if (!row) return;
    await this.upsert('orders', [{ ...row, status, updated_at: updatedAt }]);
  }

  async putOrderItems(rows: OrderItemRow[]): Promise<void> {
    if (rows.length === 0) return;
    const db = await this.database();
    await db.withTransactionAsync(async () => {
      for (const row of rows) {
        await db.runAsync(
          `INSERT INTO order_items (id, parent_id, updated_at, data) VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at, data = excluded.data
           WHERE excluded.updated_at >= order_items.updated_at`,
          row.id,
          row.order_id,
          row.created_at,
          JSON.stringify(row),
        );
      }
    });
  }

  async getOrderItems(orderId: string): Promise<OrderItemRow[]> {
    const rows = await this.getAll<{ data: string }>(
      'SELECT data FROM order_items WHERE parent_id = ? ORDER BY created_at',
      orderId,
    );
    return rows.map((row) => JSON.parse(row.data) as OrderItemRow);
  }

  putCustomers(rows: CustomerRow[]): Promise<void> {
    return this.upsert('customers', rows);
  }

  async getCustomers(): Promise<CustomerRow[]> {
    return this.readAll<CustomerRow>('customers');
  }

  putWholesaleOffers(rows: WholesaleOffer[]): Promise<void> {
    return this.upsert('wholesale_offers', rows);
  }

  async getWholesaleOffers(): Promise<WholesaleOffer[]> {
    return this.readAll<WholesaleOffer>('wholesale_offers');
  }

  async getWholesaleOffer(id: string): Promise<WholesaleOffer | null> {
    const raw = await this.get<{ data: string }>(
      'SELECT data FROM wholesale_offers WHERE id = ?',
      id,
    );
    return raw ? (JSON.parse(raw.data) as WholesaleOffer) : null;
  }

  putScammers(rows: Scammer[]): Promise<void> {
    return this.upsert('scammers', rows);
  }

  async getScammers(): Promise<Scammer[]> {
    return this.readAll<Scammer>('scammers');
  }

  putFollowUps(rows: FollowUp[]): Promise<void> {
    return this.upsert('follow_ups', rows);
  }

  async getFollowUps(): Promise<FollowUp[]> {
    return this.readAll<FollowUp>('follow_ups');
  }

  async enqueue(input: PendingMutationInput, createdAt: string): Promise<void> {
    await this.run(
      'INSERT INTO mutations (kind, data, created_at, tries) VALUES (?, ?, ?, 0)',
      input.kind,
      JSON.stringify(input.data),
      createdAt,
    );
  }

  async pendingMutations(): Promise<PendingMutation[]> {
    const rows = await this.getAll<{
      id: number;
      kind: string;
      data: string;
      created_at: string;
      tries: number;
    }>('SELECT id, kind, data, created_at, tries FROM mutations ORDER BY id');

    const mutations: PendingMutation[] = [];
    for (const row of rows) {
      // Un tipo desconocido (de otra versión) no se envía.
      if (row.kind !== 'order_status' && row.kind !== 'product_status') continue;
      mutations.push({
        id: row.id,
        kind: row.kind,
        data: JSON.parse(row.data) as PendingMutation['data'],
        createdAt: row.created_at,
        tries: row.tries,
      } as PendingMutation);
    }
    return mutations;
  }

  async removeMutation(id: number): Promise<void> {
    await this.run('DELETE FROM mutations WHERE id = ?', id);
  }

  async bumpTries(id: number): Promise<void> {
    await this.run('UPDATE mutations SET tries = tries + 1 WHERE id = ?', id);
  }

  private async database(): Promise<SQLite.SQLiteDatabase> {
    if (this.db) return this.db;
    this.opening ??= this.open();
    return this.opening;
  }

  private async open(): Promise<SQLite.SQLiteDatabase> {
    const db = await SQLite.openDatabaseAsync('gestor.db');
    await db.execAsync(SCHEMA);
    this.db = db;
    return db;
  }

  /** Inserta o reemplaza solo si la fila entrante es igual o más nueva. */
  private async upsert(table: Table, rows: readonly object[]): Promise<void> {
    if (rows.length === 0) return;
    const db = await this.database();
    await db.withTransactionAsync(async () => {
      for (const row of rows) {
        const meta = row as { id: string; updated_at?: string; created_at?: string };
        await db.runAsync(
          `INSERT INTO ${table} (id, updated_at, data) VALUES (?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at, data = excluded.data
           WHERE excluded.updated_at >= ${table}.updated_at`,
          meta.id,
          meta.updated_at ?? meta.created_at ?? new Date().toISOString(),
          JSON.stringify(row),
        );
      }
    });
  }

  private async readAll<T>(table: Table): Promise<T[]> {
    const rows = await this.getAll<{ data: string }>(`SELECT data FROM ${table}`);
    return rows.map((row) => JSON.parse(row.data) as T);
  }

  private async run(sql: string, ...params: SQLite.SQLiteBindValue[]): Promise<void> {
    const db = await this.database();
    await db.runAsync(sql, ...params);
  }

  private async get<T>(sql: string, ...params: SQLite.SQLiteBindValue[]): Promise<T | null> {
    const db = await this.database();
    return db.getFirstAsync<T>(sql, ...params);
  }

  private async getAll<T>(sql: string, ...params: SQLite.SQLiteBindValue[]): Promise<T[]> {
    const db = await this.database();
    return db.getAllAsync<T>(sql, ...params);
  }
}
