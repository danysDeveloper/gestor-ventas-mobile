import { Injectable, inject, signal } from '@angular/core';
import NetInfo from '@react-native-community/netinfo';
import { mapFollowUp, type FollowUpRow } from '../models/follow-up.model.ts';
import type { CustomerRow, OrderItemRow, OrderRow } from '../models/order.model.ts';
import type { ProductRow } from '../models/product.model.ts';
import { mapScammer, type ScammerRow } from '../models/scammer.model.ts';
import {
  mapWholesaleOffer,
  type WholesaleCommissionTierRow,
  type WholesaleOffer,
  type WholesaleOfferRow,
  type WholesalePriceTierRow,
} from '../models/wholesale.model.ts';
import { supabase } from '../supabase.client.ts';
import { SqliteStore } from './sqlite-store.ts';

/** Desde aquí se considera que nunca se sincronizó. */
const EPOCH = '1970-01-01T00:00:00.000Z';
/** Intentos máximos de un cambio en la cola. */
const MAX_TRIES = 5;
/** Solape para no perder filas con relojes desajustados. */
const OVERLAP_MS = 5000;

/**
 * Mantiene la réplica local al día y reintenta los cambios guardados.
 * Sincroniza por `updated_at`; si un pedido tiene un cambio local sin enviar,
 * no se pisa con la copia del servidor (gana la última escritura, S4.3).
 */
@Injectable({ providedIn: 'root' })
export class SyncService {
  private readonly local = inject(SqliteStore);

  /** Hay red (o no se sabe todavía). */
  readonly online = signal(true);
  readonly syncing = signal(false);
  /** Cambios locales pendientes de enviar. */
  readonly pending = signal(0);

  private started = false;
  private flushing = false;
  /** Sincronización en curso, compartida por quienes pregunten a la vez. */
  private inFlight: Promise<boolean> | null = null;

  /** Arranca la escucha de red y envía lo que quedó pendiente. */
  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;

    try {
      await this.local.init();
    } catch {
      // Sin SQLite la app sigue con red; el aviso lo da cada pantalla.
    }

    NetInfo.addEventListener((state) => {
      const online = state.isConnected !== false;
      this.online.set(online);
      if (online) void this.flush();
    });

    await this.refreshPending();
    await this.flush();
  }

  /**
   * Baja los cambios del servidor a SQLite.
   * Devuelve `false` si no hubo red o si una consulta falló.
   */
  syncAll(): Promise<boolean> {
    this.inFlight ??= this.pull().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async pull(): Promise<boolean> {
    this.syncing.set(true);

    try {
      const since = (await this.local.lastSync()) ?? EPOCH;
      const [products, orders, customers, offers, scammers, followUps] = await Promise.all([
        supabase.from('products').select('*').is('deleted_at', null).gt('updated_at', since),
        supabase.from('orders').select('*').gt('updated_at', since),
        supabase.from('customers').select('*').gt('updated_at', since),
        supabase
          .from('wholesale_offers')
          .select('*, supplier:suppliers(name)')
          .is('deleted_at', null)
          .gt('updated_at', since),
        supabase.from('scammers').select('*').is('deleted_at', null).gt('updated_at', since),
        // Los eliminados también se bajan para tacharlos en la copia local.
        supabase.from('follow_ups').select('*').gt('updated_at', since),
      ]);
      if (
        products.error ||
        orders.error ||
        customers.error ||
        offers.error ||
        scammers.error ||
        followUps.error
      ) {
        return false;
      }

      const orderRows = (orders.data ?? []) as OrderRow[];
      const offerRows = (offers.data ?? []) as unknown as WholesaleOfferRow[];

      const items = orderRows.length
        ? await supabase
            .from('order_items')
            .select('*')
            .in(
              'order_id',
              orderRows.map((row) => row.id),
            )
        : { data: [], error: null };
      if (items.error) return false;

      let mappedOffers: WholesaleOffer[] = [];
      if (offerRows.length > 0) {
        const offerIds = offerRows.map((row) => row.id);
        const [priceTiers, commissionTiers] = await Promise.all([
          supabase.from('wholesale_price_tiers').select('*').in('offer_id', offerIds),
          supabase.from('wholesale_commission_tiers').select('*').in('offer_id', offerIds),
        ]);
        if (priceTiers.error || commissionTiers.error) return false;

        const priceRows = (priceTiers.data ?? []) as WholesalePriceTierRow[];
        const commissionRows = (commissionTiers.data ?? []) as WholesaleCommissionTierRow[];
        mappedOffers = offerRows.map((row) =>
          mapWholesaleOffer(
            row,
            priceRows.filter((tier) => tier.offer_id === row.id),
            commissionRows.filter((tier) => tier.offer_id === row.id),
          ),
        );
      }

      const scammerRows = (scammers.data ?? []) as ScammerRow[];
      const followUpRows = (followUps.data ?? []) as FollowUpRow[];

      // Lo que tiene un cambio local sin enviar no se pisa.
      const pending = await this.local.pendingMutations();
      const pendingOrderIds = new Set(
        pending.flatMap((mutation) =>
          mutation.kind === 'order_status' ? [mutation.data.orderId] : [],
        ),
      );
      const pendingProductIds = new Set(
        pending.flatMap((mutation) =>
          mutation.kind === 'product_status' ? [mutation.data.productId] : [],
        ),
      );

      await this.local.putProducts(
        ((products.data ?? []) as ProductRow[]).filter((row) => !pendingProductIds.has(row.id)),
      );
      await this.local.putOrderItems((items.data ?? []) as OrderItemRow[]);
      await this.local.putCustomers((customers.data ?? []) as CustomerRow[]);
      await this.local.putWholesaleOffers(mappedOffers);
      await this.local.putScammers(scammerRows.map(mapScammer));
      await this.local.putFollowUps(followUpRows.map(mapFollowUp));

      await this.local.putOrders(orderRows.filter((row) => !pendingOrderIds.has(row.id)));
      await this.local.setLastSync(
        this.watermark([
          ...(products.data ?? []),
          ...orderRows,
          ...(customers.data ?? []),
          ...offerRows,
          ...scammerRows,
          ...followUpRows,
        ]),
      );

      this.online.set(true);
      return true;
    } catch {
      this.online.set(false);
      return false;
    } finally {
      this.syncing.set(false);
    }
  }

  /** Reintenta la cola. Para en el primer fallo, que suele ser falta de red. */
  async flush(): Promise<void> {
    if (this.flushing) return;
    this.flushing = true;

    try {
      for (const mutation of await this.local.pendingMutations()) {
        // Tras 5 intentos se deja de enviar para no probar sin fin.
        if (mutation.tries >= MAX_TRIES) continue;

        const updatedAt = new Date().toISOString();
        const { error } =
          mutation.kind === 'order_status'
            ? await supabase
                .from('orders')
                .update({ status: mutation.data.status, updated_at: updatedAt })
                .eq('id', mutation.data.orderId)
            : await supabase
                .from('products')
                .update({ status: mutation.data.status, updated_at: updatedAt })
                .eq('id', mutation.data.productId)
                .is('deleted_at', null);

        if (!error) {
          await this.local.removeMutation(mutation.id);
          continue;
        }
        await this.local.bumpTries(mutation.id);
        break;
      }
    } catch {
      this.online.set(false);
    } finally {
      this.flushing = false;
      await this.refreshPending();
    }
  }

  /**
   * Marca de la próxima sincronización: el `updated_at` más nuevo recibido,
   * con un pequeño solape atrás. Si no vino nada, la hora del teléfono.
   */
  private watermark(rows: { updated_at?: string }[]): string {
    const latest = rows
      .map((row) => row.updated_at)
      .filter((value): value is string => !!value)
      .sort()
      .pop();
    if (!latest) return new Date().toISOString();
    return new Date(new Date(latest).getTime() - OVERLAP_MS).toISOString();
  }

  private async refreshPending(): Promise<void> {
    try {
      this.pending.set((await this.local.pendingMutations()).length);
    } catch {
      this.pending.set(0);
    }
  }
}
