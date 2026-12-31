import { Component, computed, inject, signal } from '@angular/core';
import { Pressable, SafeAreaProvider, SafeAreaView, Text, View } from '@ng-native/components';
import { StatusBar } from '@ng-native/device';
import { Login } from './auth/login.ts';
import { ProductDetail } from './catalog/product-detail.ts';
import { Products } from './catalog/products.ts';
import { Commissions } from './commissions/commissions.ts';
import { AuthService } from './core/auth.service.ts';
import { SyncService } from './core/offline/sync.service.ts';
import { Dashboard } from './dashboard/dashboard.ts';
import { Customers } from './directory/customers.ts';
import { Directory } from './directory/directory.ts';
import { Finance } from './finance/finance.ts';
import { FollowUpDetail } from './follow-ups/follow-up-detail.ts';
import { FollowUps } from './follow-ups/follow-ups.ts';
import { OrderDetail } from './orders/order-detail.ts';
import { LoadingState } from './ui/loading-state.ts';
import { Orders } from './orders/orders.ts';
import { ScammerDetail } from './scammers/scammer-detail.ts';
import { Scammers } from './scammers/scammers.ts';
import { OfferDetail } from './wholesale/offer-detail.ts';
import { Offers } from './wholesale/offers.ts';

type Tab = 'home' | 'orders' | 'products' | 'offers' | 'more';

/** Pantallas que se abren desde `Más`. */
type MoreScreen =
  | 'menu'
  | 'customers'
  | 'suppliers'
  | 'channels'
  | 'scammers'
  | 'commissions'
  | 'finance'
  | 'follow-ups';

interface TabItem {
  key: Tab;
  label: string;
  glyph: string;
}

const TABS: readonly TabItem[] = [
  { key: 'home', label: 'Inicio', glyph: '◆' },
  { key: 'orders', label: 'Pedidos', glyph: '▤' },
  { key: 'products', label: 'Productos', glyph: '◫' },
  { key: 'offers', label: 'Mayoristas', glyph: '▦' },
  { key: 'more', label: 'Más', glyph: '⋯' },
];

/**
 * Raíz de la app: acceso y, con sesión, cinco pestañas con sus detalles.
 * Arranca la sincronización offline.
 */
@Component({
  selector: 'app-root',
  imports: [
    Commissions,
    Customers,
    Dashboard,
    Directory,
    Finance,
    FollowUpDetail,
    FollowUps,
    LoadingState,
    Login,
    OfferDetail,
    Offers,
    OrderDetail,
    Orders,
    Pressable,
    ProductDetail,
    Products,
    SafeAreaProvider,
    SafeAreaView,
    ScammerDetail,
    Scammers,
    Text,
    View,
  ],
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        @if (!auth.ready()) {
          <app-loading-state />
        } @else if (!auth.session()) {
          <app-login />
        } @else {
          <view class="topbar">
            <view class="topbar-text">
              @if (inMoreSub()) {
                <pressable
                  class="back"
                  accessibilityRole="button"
                  accessibilityLabel="Volver a Más"
                  testID="more-back"
                  (press)="openMore('menu')"
                >
                  <text class="back-label">‹ Más</text>
                </pressable>
              } @else {
                <text class="eyebrow">Gestor de Ventas</text>
              }
              <text class="app-title">{{ heading() }}</text>
            </view>
            @if (sync.syncing()) {
              <text class="sync">Sincronizando…</text>
            } @else if (sync.pending() > 0) {
              <text class="sync">{{ sync.pending() }} sin enviar</text>
            }
          </view>

          @if (!sync.online()) {
            <view class="offline-bar">
              <text class="offline-text">Sin conexión · ves la copia del teléfono</text>
            </view>
          }

          <view class="content">
            @switch (tab()) {
              @case ('home') {
                <app-dashboard
                  (goOrders)="open('orders')"
                  (goProducts)="open('products')"
                  (goOffers)="open('offers')"
                  (goScammers)="openMore('scammers')"
                />
              }
              @case ('orders') {
                @if (orderId(); as id) {
                  <app-order-detail [orderId]="id" (back)="orderId.set(null)" />
                } @else {
                  <app-orders (select)="orderId.set($event)" />
                }
              }
              @case ('offers') {
                @if (offerId(); as id) {
                  <app-offer-detail [offerId]="id" (back)="offerId.set(null)" />
                } @else {
                  <app-offers (select)="offerId.set($event)" />
                }
              }
              @case ('products') {
                @if (productId(); as id) {
                  <app-product-detail [productId]="id" (back)="productId.set(null)" />
                } @else {
                  <app-products (select)="productId.set($event)" />
                }
              }
              @case ('more') {
                @switch (more()) {
                  @case ('customers') {
                    <app-customers />
                  }
                  @case ('suppliers') {
                    <app-directory kind="suppliers" />
                  }
                  @case ('channels') {
                    <app-directory kind="channels" />
                  }
                  @case ('scammers') {
                    @if (scammerId(); as id) {
                      <app-scammer-detail [reportId]="id" (back)="scammerId.set(null)" />
                    } @else {
                      <app-scammers (select)="scammerId.set($event)" />
                    }
                  }
                  @case ('commissions') {
                    <app-commissions />
                  }
                  @case ('finance') {
                    <app-finance />
                  }
                  @case ('follow-ups') {
                    @if (followUpId(); as id) {
                      <app-follow-up-detail [followUpId]="id" (back)="followUpId.set(null)" />
                    } @else {
                      <app-follow-ups (select)="followUpId.set($event)" />
                    }
                  }
                  @default {
                    <view class="menu">
                      @if (auth.session()?.user?.email; as email) {
                        <view class="account">
                          <text class="account-label">Sesión</text>
                          <text class="account-email">{{ email }}</text>
                        </view>
                      }
                      <view class="group">
                        <pressable
                          class="line"
                          accessibilityRole="button"
                          testID="more-customers"
                          (press)="openMore('customers')"
                        >
                          <text class="line-title">Clientes</text>
                          <text class="chevron">›</text>
                        </pressable>
                        <pressable
                          class="line"
                          accessibilityRole="button"
                          testID="more-suppliers"
                          (press)="openMore('suppliers')"
                        >
                          <text class="line-title">Proveedores</text>
                          <text class="chevron">›</text>
                        </pressable>
                        <pressable
                          class="line"
                          accessibilityRole="button"
                          testID="more-channels"
                          (press)="openMore('channels')"
                        >
                          <text class="line-title">Canales</text>
                          <text class="chevron">›</text>
                        </pressable>
                        <pressable
                          class="line"
                          accessibilityRole="button"
                          testID="more-scammers"
                          (press)="openMore('scammers')"
                        >
                          <text class="line-title">Estafadores</text>
                          <text class="chevron">›</text>
                        </pressable>
                      </view>
                      <view class="group">
                        <pressable
                          class="line"
                          accessibilityRole="button"
                          testID="more-commissions"
                          (press)="openMore('commissions')"
                        >
                          <view class="line-text">
                            <text class="line-title">Comisiones</text>
                            <text class="line-meta">Pendiente y cobrado</text>
                          </view>
                          <text class="chevron">›</text>
                        </pressable>
                        <pressable
                          class="line"
                          accessibilityRole="button"
                          testID="more-finance"
                          (press)="openMore('finance')"
                        >
                          <view class="line-text">
                            <text class="line-title">Finanzas</text>
                            <text class="line-meta">Neto, gastos y movimientos</text>
                          </view>
                          <text class="chevron">›</text>
                        </pressable>
                        <pressable
                          class="line"
                          accessibilityRole="button"
                          testID="more-follow-ups"
                          (press)="openMore('follow-ups')"
                        >
                          <view class="line-text">
                            <text class="line-title">Seguimiento</text>
                            <text class="line-meta">Postventa y encargos</text>
                          </view>
                          <text class="chevron">›</text>
                        </pressable>
                      </view>
                      <pressable
                        class="exit"
                        accessibilityRole="button"
                        testID="sign-out"
                        (press)="signOut()"
                      >
                        <text class="exit-label">Salir</text>
                      </pressable>
                    </view>
                  }
                }
              }
            }
          </view>

          @if (showNav()) {
            <view class="tabs">
              @for (item of tabs; track item.key) {
                <pressable
                  class="tab"
                  accessibilityRole="button"
                  [accessibilityState]="{ selected: tab() === item.key }"
                  [testID]="'tab-' + item.key"
                  (press)="open(item.key)"
                >
                  <text class="tab-glyph" [class.active]="tab() === item.key">{{ item.glyph }}</text>
                  <text class="tab-label" [class.active]="tab() === item.key">{{ item.label }}</text>
                </pressable>
              }
            </view>
          }
        }
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen {
      flex: 1;
      background-color: #f4efe9;
    }
    .topbar {
      flex-direction: row;
      align-items: flex-end;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 16px 6px;
    }
    .topbar-text {
      gap: 1px;
    }
    .eyebrow {
      color: #9d3b2d;
      font-size: 11px;
      font-weight: 700;
    }
    .app-title {
      color: #26201c;
      font-size: 24px;
      font-weight: 700;
    }
    .sync {
      color: #6b615c;
      font-size: 11px;
      font-weight: 600;
    }
    .offline-bar {
      margin: 2px 16px 6px;
      padding: 8px 12px;
      border-radius: 10px;
      background-color: #f7e3e0;
    }
    .offline-text {
      color: #b3352b;
      font-size: 12px;
      font-weight: 600;
    }
    .content {
      flex: 1;
    }
    .menu {
      gap: 12px;
      padding: 6px 16px 24px;
    }
    .account {
      gap: 2px;
      padding: 12px 14px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .account-label {
      color: #6b615c;
      font-size: 11px;
      font-weight: 700;
    }
    .account-email {
      color: #26201c;
      font-size: 14px;
      font-weight: 600;
    }
    .group {
      padding: 2px 14px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .line {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 14px 0;
      border-bottom-width: 1px;
      border-bottom-color: #efe7e0;
    }
    .line-title {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .line-text {
      flex: 1;
      gap: 2px;
    }
    .line-meta {
      color: #6b615c;
      font-size: 12px;
    }
    .back {
      align-self: flex-start;
      padding: 2px 0 4px;
    }
    .back-label {
      color: #9d3b2d;
      font-size: 13px;
      font-weight: 700;
    }
    .chevron {
      color: #b7a99d;
      font-size: 18px;
    }
    .exit {
      align-items: center;
      padding: 13px;
      border-radius: 12px;
      background-color: #f6e7e2;
    }
    .exit-label {
      color: #9d3b2d;
      font-size: 15px;
      font-weight: 700;
    }
    .tabs {
      flex-direction: row;
      padding: 6px 8px 8px;
      border-top-width: 1px;
      border-top-color: #e7ddd4;
      background-color: #fbf7f2;
    }
    .tab {
      flex: 1;
      align-items: center;
      gap: 3px;
      padding: 8px 2px;
    }
    .tab-glyph {
      color: #b7a99d;
      font-size: 19px;
    }
    .tab-label {
      color: #6b615c;
      font-size: 10px;
      font-weight: 600;
    }
    .tab-glyph.active {
      color: #9d3b2d;
    }
    .tab-label.active {
      color: #9d3b2d;
      font-weight: 700;
    }
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly sync = inject(SyncService);

  protected readonly tabs = TABS;
  protected readonly tab = signal<Tab>('home');
  protected readonly more = signal<MoreScreen>('menu');
  protected readonly productId = signal<string | null>(null);
  protected readonly orderId = signal<string | null>(null);
  protected readonly offerId = signal<string | null>(null);
  protected readonly scammerId = signal<string | null>(null);
  protected readonly followUpId = signal<string | null>(null);

  protected readonly showNav = computed(
    () =>
      !this.productId() &&
      !this.orderId() &&
      !this.offerId() &&
      !this.scammerId() &&
      !this.followUpId(),
  );

  /** Dentro de una pantalla de `Más`: la cabecera muestra la vuelta. */
  protected readonly inMoreSub = computed(
    () => this.tab() === 'more' && this.more() !== 'menu',
  );

  protected readonly heading = computed(() => {
    if (this.tab() === 'more') {
      switch (this.more()) {
        case 'customers':
          return 'Clientes';
        case 'suppliers':
          return 'Proveedores';
        case 'channels':
          return 'Canales';
        case 'scammers':
          return 'Estafadores';
        case 'commissions':
          return 'Comisiones';
        case 'finance':
          return 'Finanzas';
        case 'follow-ups':
          return 'Seguimiento';
        default:
          return 'Más';
      }
    }
    return TABS.find((item) => item.key === this.tab())?.label ?? 'Gestor';
  });

  constructor() {
    inject(StatusBar).set({ style: 'auto' });
    void this.sync.start();
  }

  /** Cambia de pestaña y cierra cualquier detalle abierto. */
  protected open(tab: Tab): void {
    this.closeDetails();
    this.tab.set(tab);
    if (tab === 'more') this.more.set('menu');
  }

  /** Abre una pantalla de `Más`. */
  protected openMore(screen: MoreScreen): void {
    this.closeDetails();
    this.tab.set('more');
    this.more.set(screen);
  }

  protected async signOut(): Promise<void> {
    this.closeDetails();
    this.more.set('menu');
    this.tab.set('home');
    await this.auth.signOut();
  }

  private closeDetails(): void {
    this.productId.set(null);
    this.orderId.set(null);
    this.offerId.set(null);
    this.scammerId.set(null);
    this.followUpId.set(null);
  }
}
