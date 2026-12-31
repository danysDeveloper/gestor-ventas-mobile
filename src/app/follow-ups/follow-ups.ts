import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { FollowUpService } from '../core/follow-up.service.ts';
import {
  FOLLOW_UP_KIND_LABELS,
  FOLLOW_UP_STATUSES,
  FOLLOW_UP_STATUS_LABELS,
  formatFollowUpDate,
  isOverdue,
  matchesFollowUpQuery,
  sortFollowUps,
  todayIso,
  type FollowUp,
  type FollowUpStatus,
} from '../core/models/follow-up.model.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { FilterChips } from '../ui/filter-chips.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { StatusPill, type PillTone } from '../ui/status-pill.ts';
import { FollowUpForm } from './follow-up-form.ts';

const FILTERS = [
  { key: 'todos', label: 'Todos' },
  ...FOLLOW_UP_STATUSES.map((status) => ({
    key: status,
    label: FOLLOW_UP_STATUS_LABELS[status],
  })),
];

/** Seguimiento: postventa y encargos, con búsqueda y filtros por estado. */
@Component({
  selector: 'app-follow-ups',
  imports: [
    EmptyState,
    FilterChips,
    FollowUpForm,
    LoadingState,
    Pressable,
    ScrollView,
    StatusPill,
    Text,
    TextInput,
    View,
  ],
  template: `
    @if (creating()) {
      <app-follow-up-form (saved)="closeForm()" (cancel)="closeForm()" />
    } @else {
    <view class="head">
      <text-input
        testID="follow-up-search"
        class="input"
        accessibilityLabel="Buscar seguimiento"
        placeholder="Cliente, teléfono o motivo"
        autoCapitalize="none"
        [value]="query()"
        (changeText)="query.set($event)"
      />
      <pressable
        class="add"
        accessibilityRole="button"
        testID="new-follow-up"
        (press)="creating.set(true)"
      >
        <text class="add-label">+ Nuevo</text>
      </pressable>
    </view>
    <app-filter-chips [options]="filters" [selected]="filter()" (select)="filter.set($event)" />

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <app-empty-state
        glyph="!"
        title="No se pudieron cargar los seguimientos"
        [hint]="error() ?? ''"
        actionLabel="Reintentar"
        (action)="load()"
      />
    } @else if (filtered().length === 0) {
      <app-empty-state
        glyph="◷"
        [title]="query().trim() || filter() !== 'todos' ? 'Ningún seguimiento coincide' : 'No hay seguimientos'"
        [hint]="query().trim() || filter() !== 'todos' ? 'Cambia el filtro o la búsqueda' : 'Pulsa + Nuevo para crear el primero'"
      />
    } @else {
      <scroll-view class="scroll">
        <view class="list">
          @for (item of filtered(); track item.id) {
            <pressable
              class="row"
              accessibilityRole="button"
              [testID]="'follow-up-' + item.id"
              (press)="select.emit(item.id)"
            >
              <view class="row-text">
                <text class="name">{{ item.customerName }}</text>
                <text class="subject">{{ item.subject ?? kindLabel(item) }}</text>
                <text class="meta">{{ item.phone ?? 'Sin teléfono' }}</text>
                <text class="meta">
                  {{ kindLabel(item) }} · {{ nextText(item) }}
                </text>
                <view class="tags">
                  <app-status-pill [label]="statusLabel(item)" [tone]="tone(item)" />
                  @if (overdue(item)) {
                    <view class="overdue">
                      <text class="overdue-text">Vencido</text>
                    </view>
                  }
                </view>
              </view>
            </pressable>
          }
        </view>
      </scroll-view>
    }
    }
  `,
  styles: `
    :host {
      flex: 1;
    }
    .head {
      flex-direction: row;
      align-items: center;
      gap: 8px;
      padding: 0 16px 10px;
    }
    .add {
      padding: 11px 14px;
      border-radius: 12px;
      background-color: #9d3b2d;
    }
    .add-label {
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
    }
    .input {
      flex: 1;
      padding: 11px 14px;
      border-radius: 12px;
      border-width: 1px;
      border-color: #e7ddd4;
      background-color: #fffaf6;
      color: #26201c;
      font-size: 15px;
    }
    .scroll {
      flex: 1;
    }
    .list {
      gap: 8px;
      padding: 0 16px 24px;
    }
    .row {
      flex-direction: row;
      align-items: flex-start;
      padding: 12px 14px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .row-text {
      flex: 1;
      gap: 3px;
    }
    .name {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .subject {
      color: #9d3b2d;
      font-size: 13px;
      font-weight: 600;
    }
    .meta {
      color: #6b615c;
      font-size: 12px;
    }
    .tags {
      flex-direction: row;
      align-items: center;
      gap: 6px;
      margin-top: 3px;
    }
    .overdue {
      padding: 4px 8px;
      border-radius: 999px;
      background-color: #ffe6e3;
    }
    .overdue-text {
      color: #be2323;
      font-size: 11px;
      font-weight: 700;
    }
  `,
})
export class FollowUps implements OnInit {
  private readonly service = inject(FollowUpService);

  /** El usuario tocó un seguimiento. */
  readonly select = output<string>();

  protected readonly filters = FILTERS;
  protected readonly items = signal<FollowUp[]>([]);
  protected readonly creating = signal(false);
  protected readonly query = signal('');
  protected readonly filter = signal<string>('todos');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  private readonly today = todayIso();

  protected readonly filtered = computed(() => {
    const filter = this.filter();
    return sortFollowUps(
      this.items().filter(
        (item) =>
          (filter === 'todos' || item.status === filter) &&
          matchesFollowUpQuery(item, this.query()),
      ),
    );
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    // Primero la copia local: la lista aparece al momento, sin esperar red.
    try {
      const cached = await this.service.cached();
      if (cached.length > 0) {
        this.items.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.items.set(await this.service.list());
    } catch {
      if (this.items().length === 0) this.error.set('Sin conexión y sin copia en el teléfono');
    } finally {
      this.loading.set(false);
    }
  }

  /** Cierra el formulario y recarga la lista con el seguimiento nuevo. */
  protected closeForm(): void {
    this.creating.set(false);
    void this.load();
  }

  protected kindLabel(item: FollowUp): string {
    return FOLLOW_UP_KIND_LABELS[item.kind];
  }

  protected statusLabel(item: FollowUp): string {
    return FOLLOW_UP_STATUS_LABELS[item.status];
  }

  protected nextText(item: FollowUp): string {
    return item.nextContactDate
      ? `Contactar el ${formatFollowUpDate(item.nextContactDate)}`
      : 'Sin fecha de contacto';
  }

  protected overdue(item: FollowUp): boolean {
    return isOverdue(item, this.today);
  }

  protected tone(item: FollowUp): PillTone {
    const status: FollowUpStatus = item.status;
    if (status === 'resuelto') return 'success';
    if (status === 'contactado') return 'info';
    return 'warning';
  }
}
