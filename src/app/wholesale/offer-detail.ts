import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { Image, Pressable, ScrollView, Text, View } from '@ng-native/components';
import { CatalogService } from '../core/catalog.service.ts';
import {
  WHOLESALE_OFFER_KIND_LABELS,
  WHOLESALE_OFFER_STATUS_LABELS,
  type WholesaleOffer,
} from '../core/models/wholesale.model.ts';
import { WholesaleService } from '../core/wholesale.service.ts';
import { commissionText, priceLines } from '../core/wholesale-display.ts';
import { LoadingState } from '../ui/loading-state.ts';

/** Detalle de una oferta mayorista: foto, empaque, precios y comisión. */
@Component({
  selector: 'app-offer-detail',
  imports: [
    Image,
    LoadingState,
    Pressable,
    ScrollView,
    Text,
    View,
  ],
  template: `
    <view class="top">
      <pressable class="back" accessibilityRole="button" (press)="back.emit()">
        <text class="back-label">Volver</text>
      </pressable>
    </view>

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <view class="state">
        <text class="error">{{ error() }}</text>
        <pressable class="retry" accessibilityRole="button" (press)="load()">
          <text class="retry-label">Reintentar</text>
        </pressable>
      </view>
    } @else if (offer(); as data) {
      <scroll-view class="body">
        <view class="body-inner">
          @if (photo(); as image) {
            <image class="photo" [src]="image" />
          }
          <text class="name">{{ data.name }}</text>
          <text class="meta">
            {{ kindLabel(data) }} · {{ statusLabel(data) }} ·
            {{ data.supplierName ?? 'Sin proveedor' }}
          </text>

          @if (data.description; as description) {
            <text class="description">{{ description }}</text>
          }

          @if (data.kind === 'normal') {
            <view class="fields">
              <view class="field">
                <text class="label">Empaque</text>
                <text class="value">{{ packageText(data) }}</text>
              </view>
              <view class="field">
                <text class="label">Unidades por empaque</text>
                <text class="value">{{ data.unitsPerPackage ?? '—' }}</text>
              </view>
              <view class="field">
                <text class="label">Unidad base</text>
                <text class="value">{{ data.baseUnit ?? '—' }}</text>
              </view>
            </view>
          }

          <view class="block">
            <text class="block-title">Precios</text>
            @for (line of prices(); track $index) {
              <text class="line">{{ line }}</text>
            }
          </view>

          @if (commission(); as text) {
            <text class="commission">{{ text }}</text>
          }

          @if (data.notes; as notes) {
            <view class="block">
              <text class="block-title">Notas</text>
              <text class="line">{{ notes }}</text>
            </view>
          }
        </view>
      </scroll-view>
    } @else {
      <view class="state">
        <text class="empty">No se encontró la oferta</text>
      </view>
    }
  `,
  styles: `
    :host {
      flex: 1;
      background-color: #f4efe9;
    }
    .top {
      padding: 8px 16px;
    }
    .back {
      align-self: flex-start;
      padding: 8px 12px;
      border-radius: 8px;
      background-color: #fffaf6;
    }
    .back-label {
      color: #9d3b2d;
      font-size: 15px;
      font-weight: 600;
    }
    .state {
      align-items: center;
      gap: 12px;
      padding: 24px;
    }
    .error {
      color: #b3352b;
      font-size: 15px;
      text-align: center;
    }
    .empty {
      color: #6b615c;
      font-size: 15px;
    }
    .retry {
      padding: 10px 16px;
      border-radius: 8px;
      background-color: #9d3b2d;
    }
    .retry-label {
      color: #ffffff;
      font-size: 15px;
      font-weight: 600;
    }
    .body {
      flex: 1;
    }
    .body-inner {
      gap: 6px;
      padding: 0 16px 24px;
    }
    .photo {
      width: 100%;
      aspect-ratio: 4 / 3;
      margin-bottom: 10px;
      border-radius: 10px;
      background-color: #e7dfd7;
    }
    .name {
      color: #26201c;
      font-size: 22px;
      font-weight: 700;
    }
    .meta {
      color: #6b615c;
      font-size: 13px;
    }
    .description {
      margin-top: 8px;
      color: #26201c;
      font-size: 15px;
    }
    .fields {
      gap: 10px;
      margin-top: 14px;
      padding: 14px;
      border-radius: 10px;
      background-color: #fffaf6;
    }
    .field {
      flex-direction: row;
      justify-content: space-between;
      gap: 12px;
    }
    .label {
      color: #6b615c;
      font-size: 14px;
    }
    .value {
      color: #26201c;
      font-size: 14px;
      font-weight: 600;
    }
    .block {
      gap: 6px;
      margin-top: 12px;
      padding: 14px;
      border-radius: 10px;
      background-color: #fffaf6;
    }
    .block-title {
      color: #6b615c;
      font-size: 13px;
    }
    .line {
      color: #26201c;
      font-size: 14px;
    }
    .commission {
      margin-top: 10px;
      color: #6b615c;
      font-size: 13px;
    }
  `,
})
export class OfferDetail implements OnInit {
  private readonly wholesale = inject(WholesaleService);
  private readonly catalog = inject(CatalogService);

  readonly offerId = input.required<string>();
  readonly back = output<void>();

  protected readonly offer = signal<WholesaleOffer | null>(null);
  protected readonly photo = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    // Primero la copia local: la oferta aparece al momento, sin esperar red.
    try {
      const cached = await this.wholesale.cachedGet(this.offerId());
      if (cached) {
        this.offer.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      const offer = await this.wholesale.get(this.offerId());
      this.offer.set(offer);
      this.photo.set(null);
      if (offer && offer.images.length > 0) {
        const urls = await this.catalog.imageUrls(offer.images.slice(0, 1));
        this.photo.set(urls[0] ?? null);
      }
    } catch {
      if (!this.offer()) this.error.set('No se pudo cargar la oferta');
    } finally {
      this.loading.set(false);
    }
  }

  protected prices(): string[] {
    const offer = this.offer();
    return offer ? priceLines(offer) : [];
  }

  protected commission(): string {
    const offer = this.offer();
    return offer ? commissionText(offer) : '';
  }

  protected kindLabel(offer: WholesaleOffer): string {
    return WHOLESALE_OFFER_KIND_LABELS[offer.kind];
  }

  protected statusLabel(offer: WholesaleOffer): string {
    return WHOLESALE_OFFER_STATUS_LABELS[offer.status];
  }

  protected packageText(offer: WholesaleOffer): string {
    return offer.packageUnit ?? '—';
  }
}
