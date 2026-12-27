import { Component, inject, signal } from '@angular/core';
import { Pressable, SafeAreaProvider, SafeAreaView, Text, View } from '@ng-native/components';
import { StatusBar } from '@ng-native/device';
import { Login } from './auth/login.ts';
import { ProductDetail } from './catalog/product-detail.ts';
import { Products } from './catalog/products.ts';
import { AuthService } from './core/auth.service.ts';
import { SyncService } from './core/offline/sync.service.ts';
import { OrderDetail } from './orders/order-detail.ts';
import { Orders } from './orders/orders.ts';

type Tab = 'products' | 'orders';

/**
 * Raíz de la app: acceso, y con sesión dos pestañas (productos y pedidos)
 * con su detalle. Arranca la sincronización offline.
 */
@Component({
  selector: 'app-root',
  imports: [
    Login,
    OrderDetail,
    Orders,
    Pressable,
    ProductDetail,
    Products,
    SafeAreaProvider,
    SafeAreaView,
    Text,
    View,
  ],
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        @if (!auth.ready()) {
          <view class="center">
            <text class="hint">Cargando…</text>
          </view>
        } @else if (!auth.session()) {
          <app-login />
        } @else {
          <view class="bar">
            <text class="app-title">Gestor de Ventas</text>
            <view class="bar-right">
              @if (!sync.online()) {
                <text class="offline">Sin conexión</text>
              }
              @if (sync.pending() > 0) {
                <text class="pending">{{ sync.pending() }} sin enviar</text>
              }
              <pressable class="exit" accessibilityRole="button" (press)="signOut()">
                <text class="exit-label">Salir</text>
              </pressable>
            </view>
          </view>

          @if (tab() === 'products') {
            @if (productId(); as id) {
              <app-product-detail [productId]="id" (back)="productId.set(null)" />
            } @else {
              <app-products (select)="productId.set($event)" />
            }
          } @else {
            @if (orderId(); as id) {
              <app-order-detail [orderId]="id" (back)="orderId.set(null)" />
            } @else {
              <app-orders (select)="orderId.set($event)" />
            }
          }

          @if (!productId() && !orderId()) {
            <view class="tabs">
              <pressable
                class="tab"
                [class.active]="tab() === 'products'"
                accessibilityRole="button"
                testID="tab-products"
                (press)="tab.set('products')"
              >
                <text class="tab-label">Productos</text>
              </pressable>
              <pressable
                class="tab"
                [class.active]="tab() === 'orders'"
                accessibilityRole="button"
                testID="tab-orders"
                (press)="tab.set('orders')"
              >
                <text class="tab-label">Pedidos</text>
              </pressable>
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
    .center {
      flex: 1;
      justify-content: center;
      padding: 24px;
    }
    .hint {
      color: #6b615c;
      font-size: 15px;
    }
    .bar {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 12px 16px 0;
    }
    .app-title {
      color: #26201c;
      font-size: 17px;
      font-weight: 700;
    }
    .bar-right {
      flex-direction: row;
      align-items: center;
      gap: 8px;
    }
    .offline {
      color: #b3352b;
      font-size: 12px;
    }
    .pending {
      color: #6b615c;
      font-size: 12px;
    }
    .exit {
      padding: 8px 12px;
      border-radius: 8px;
      background-color: #fffaf6;
    }
    .exit-label {
      color: #9d3b2d;
      font-size: 14px;
      font-weight: 600;
    }
    .tabs {
      flex-direction: row;
      gap: 8px;
      padding: 10px 16px 16px;
    }
    .tab {
      flex: 1;
      align-items: center;
      padding: 10px;
      border-radius: 8px;
      background-color: #fffaf6;
    }
    .tab.active {
      background-color: #9d3b2d;
    }
    .tab-label {
      color: #26201c;
      font-size: 14px;
      font-weight: 600;
    }
    .tab.active .tab-label {
      color: #ffffff;
    }
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly sync = inject(SyncService);

  protected readonly tab = signal<Tab>('products');
  protected readonly productId = signal<string | null>(null);
  protected readonly orderId = signal<string | null>(null);

  constructor() {
    inject(StatusBar).set({ style: 'auto' });
    void this.sync.start();
  }

  protected async signOut(): Promise<void> {
    this.productId.set(null);
    this.orderId.set(null);
    await this.auth.signOut();
  }
}
