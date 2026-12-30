import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { formatReportedDate, matchesScammerQuery, type Scammer } from '../core/models/scammer.model.ts';
import { ScammerService } from '../core/scammer.service.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { ScammerForm } from './scammer-form.ts';

/** Reportes de estafadores con búsqueda local. Solo lectura. */
@Component({
  selector: 'app-scammers',
  imports: [
    EmptyState,
    LoadingState,
    Pressable,
    ScammerForm,
    ScrollView,
    Text,
    TextInput,
    View,
  ],
  template: `
    @if (creating()) {
      <app-scammer-form (saved)="closeForm()" (cancel)="closeForm()" />
    } @else {
    <view class="head">
      <text-input
        testID="scammer-search"
        class="input"
        accessibilityLabel="Buscar reporte"
        placeholder="Nombre, teléfono, dirección o quién reportó"
        autoCapitalize="none"
        [value]="query()"
        (changeText)="query.set($event)"
      />
      <pressable
        class="add"
        accessibilityRole="button"
        testID="new-scammer"
        (press)="creating.set(true)"
      >
        <text class="add-label">+ Nuevo</text>
      </pressable>
    </view>

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <app-empty-state
        glyph="!"
        title="No se pudieron cargar los reportes"
        [hint]="error() ?? ''"
        actionLabel="Reintentar"
        (action)="load()"
      />
    } @else if (filtered().length === 0) {
      <app-empty-state
        glyph="⛨"
        [title]="query().trim() ? 'No hay reportes que coincidan' : 'No hay reportes'"
        [hint]="query().trim() ? 'Prueba con otro nombre o teléfono' : 'Pulsa + Nuevo para registrar uno'"
      />
    } @else {
      <scroll-view class="scroll">
        <view class="list">
          @for (report of filtered(); track report.id) {
            <pressable
              class="row"
              accessibilityRole="button"
              [testID]="'scammer-' + report.id"
              (press)="select.emit(report.id)"
            >
              <view class="avatar">
                <text class="avatar-text">{{ initial(report.name) }}</text>
              </view>
              <view class="row-text">
                <text class="name">{{ report.name }}</text>
                <text class="phones">{{ phonesText(report) }}</text>
                <text class="meta">{{ report.address ?? 'Sin dirección' }}</text>
                <text class="meta">
                  {{ report.reportedBy ?? 'Sin autor' }} · {{ date(report.reportedAt) }}
                </text>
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
      gap: 12px;
      padding: 12px 14px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .avatar {
      align-items: center;
      justify-content: center;
      width: 42px;
      height: 42px;
      border-radius: 21px;
      background-color: #f7e3e0;
    }
    .avatar-text {
      color: #b3352b;
      font-size: 16px;
      font-weight: 700;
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
    .phones {
      color: #9d3b2d;
      font-size: 13px;
      font-weight: 600;
    }
    .meta {
      color: #6b615c;
      font-size: 12px;
    }
  `,
})
export class Scammers implements OnInit {
  private readonly service = inject(ScammerService);

  readonly select = output<string>();

  protected readonly reports = signal<Scammer[]>([]);
  protected readonly creating = signal(false);
  protected readonly query = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly filtered = computed(() =>
    this.reports().filter((report) => matchesScammerQuery(report, this.query())),
  );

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
        this.reports.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.reports.set(await this.service.list());
    } catch {
      if (this.reports().length === 0) this.error.set('Sin conexión y sin copia en el teléfono');
    } finally {
      this.loading.set(false);
    }
  }

  /** Cierra el formulario y recarga la lista con el reporte nuevo. */
  protected closeForm(): void {
    this.creating.set(false);
    void this.load();
  }

  protected phonesText(report: Scammer): string {
    return report.phones.length > 0 ? report.phones.join(' · ') : 'Sin teléfono';
  }

  protected initial(name: string): string {
    return name.trim().charAt(0).toUpperCase() || '?';
  }

  protected date = formatReportedDate;
}
