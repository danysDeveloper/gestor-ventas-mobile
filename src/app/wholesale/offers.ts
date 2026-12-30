import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import {
  WHOLESALE_OFFER_KIND_LABELS,
  WHOLESALE_OFFER_STATUS_LABELS,
  type WholesaleOffer,
} from '../core/models/wholesale.model.ts';
import { WholesaleService } from '../core/wholesale.service.ts';
import { priceLines } from '../core/wholesale-display.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { FilterChips } from '../ui/filter-chips.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { StatusPill } from '../ui/status-pill.ts';

const FILTERS = [
  { key: 'all', label: 'Todas' },
  { key: 'active', label: 'Activas' },
  { key: 'normal', label: 'Normal' },
  { key: 'import', label: 'Importación' },
] as const;

/** Ofertas mayoristas con buscador y filtros por tipo o estado. */
@Component({
  selector: 'app-offers',
  imports: [
    EmptyState,
    FilterChips,
    LoadingState,
    Pressable,
    ScrollView,
    StatusPill,
    Text,
    TextInput,
    View,
  ],
  template: `
    <view class="head">
      <text-input
        testID="offer-search"
        class="input"
        accessibilityLabel="Buscar oferta"
        placeholder="Buscar por oferta o proveedor"
        autoCapitalize="none"
        [value]="query()"
        (changeText)="query.set($event)"
      />
    </view>
    <app-filter-chips [options]="filters" [selected]="filter()" (select)="filter.set($event)" />

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <app-empty-state
        glyph="!"
        title="No se pudieron cargar las ofertas"
        [hint]="error() ?? ''"
        actionLabel="Reintentar"
        (action)="load()"
      />
    } @else if (filtered().length === 0) {
      <app-empty-state
        glyph="▦"
        [title]="query().trim() || filter() !== 'all' ? 'Ninguna oferta coincide' : 'No hay ofertas mayoristas'"
        [hint]="query().trim() || filter() !== 'all' ? 'Cambia el filtro o la búsqueda' : 'Se crean desde la web'"
      />
    } @else {
      <text class="count">{{ filtered().length }} ofertas</text>
      <scroll-view class="scroll">
        <view class="list">
          @for (offer of filtered(); track offer.id) {
            <pressable
              class="row"
              accessibilityRole="button"
              [testID]="'offer-' + offer.id"
              (press)="select.emit(offer.id)"
            >
              <view class="top">
                <view class="row-text">
                  <text class="name">{{ offer.name }}</text>
                  <text class="meta">{{ offer.supplierName ?? 'Sin proveedor' }}</text>
                </view>
                <app-status-pill
                  [label]="statusLabel(offer)"
                  [tone]="offer.status === 'active' ? 'success' : 'warning'"
                />
              </view>
              <view class="bottom">
                <app-status-pill [label]="kindLabel(offer)" tone="primary" />
                <text class="price">{{ firstPrice(offer) }}</text>
              </view>
            </pressable>
          }
        </view>
      </scroll-view>
    }
  `,
  styles: `
    :host {
      flex: 1;
    }
    .head {
      padding: 0 16px 10px;
    }
    .input {
      padding: 11px 14px;
      border-radius: 12px;
      border-width: 1px;
      border-color: #e7ddd4;
      background-color: #fffaf6;
      color: #26201c;
      font-size: 15px;
    }
    .count {
      padding: 0 18px 8px;
      color: #6b615c;
      font-size: 12px;
      font-weight: 600;
    }
    .scroll {
      flex: 1;
    }
    .list {
      gap: 8px;
      padding: 0 16px 24px;
    }
    .row {
      gap: 10px;
      padding: 14px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .top {
      flex-direction: row;
      align-items: flex-start;
      gap: 10px;
    }
    .row-text {
      flex: 1;
      gap: 2px;
    }
    .name {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .meta {
      color: #6b615c;
      font-size: 12px;
    }
    .bottom {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .price {
      color: #26201c;
      font-size: 14px;
      font-weight: 700;
    }
  `,
})
export class Offers implements OnInit {
  private readonly wholesale = inject(WholesaleService);

  readonly select = output<string>();

  protected readonly filters = FILTERS;
  protected readonly offers = signal<WholesaleOffer[]>([]);
  protected readonly query = signal('');
  protected readonly filter = signal<string>('all');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const text = this.query().trim().toLowerCase();
    return this.offers().filter((offer) => {
      if (this.filter() === 'active' && offer.status !== 'active') return false;
      if ((this.filter() === 'normal' || this.filter() === 'import') && offer.kind !== this.filter()) {
        return false;
      }
      if (!text) return true;
      return `${offer.name} ${offer.supplierName ?? ''}`.toLowerCase().includes(text);
    });
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    // Primero la copia local: la lista aparece al momento, sin esperar red.
    try {
      const cached = await this.wholesale.cached();
      if (cached.length > 0) {
        this.offers.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.offers.set(await this.wholesale.list());
    } catch {
      if (this.offers().length === 0) this.error.set('Sin conexión y sin copia en el teléfono');
    } finally {
      this.loading.set(false);
    }
  }

  protected kindLabel(offer: WholesaleOffer): string {
    return WHOLESALE_OFFER_KIND_LABELS[offer.kind];
  }

  protected statusLabel(offer: WholesaleOffer): string {
    return WHOLESALE_OFFER_STATUS_LABELS[offer.status];
  }

  protected firstPrice(offer: WholesaleOffer): string {
    return priceLines(offer)[0] ?? '—';
  }
}
