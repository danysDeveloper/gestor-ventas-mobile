import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { Pressable, ScrollView, Text, View } from '@ng-native/components';
import { formatReportedDate, type Scammer } from '../core/models/scammer.model.ts';
import { ScammerService } from '../core/scammer.service.ts';
import { LoadingState } from '../ui/loading-state.ts';

/** Detalle de un reporte de estafador. Solo lectura. */
@Component({
  selector: 'app-scammer-detail',
  imports: [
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
    } @else if (report(); as data) {
      <scroll-view class="body">
        <view class="body-inner">
          <text class="name">{{ data.name }}</text>
          <text class="date">Reportado el {{ date(data.reportedAt) }}</text>

          <view class="block">
            <text class="block-title">Teléfonos</text>
            @for (phone of data.phones; track $index) {
              <text class="line">{{ phone }}</text>
            } @empty {
              <text class="line">Sin teléfono</text>
            }
          </view>

          <view class="block">
            <text class="block-title">Dirección</text>
            <text class="line">{{ data.address ?? '—' }}</text>
          </view>

          @if (data.details; as details) {
            <view class="block">
              <text class="block-title">Detalles</text>
              <text class="line">{{ details }}</text>
            </view>
          }

          <view class="block">
            <text class="block-title">Reportado por</text>
            <text class="line">{{ data.reportedBy ?? '—' }}</text>
          </view>
        </view>
      </scroll-view>
    } @else {
      <view class="state">
        <text class="empty">No se encontró el reporte</text>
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
    .name {
      color: #26201c;
      font-size: 22px;
      font-weight: 700;
    }
    .date {
      color: #6b615c;
      font-size: 13px;
    }
    .block {
      gap: 4px;
      margin-top: 10px;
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
      font-size: 15px;
    }
  `,
})
export class ScammerDetail implements OnInit {
  private readonly service = inject(ScammerService);

  readonly reportId = input.required<string>();
  readonly back = output<void>();

  protected readonly report = signal<Scammer | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    // Primero la copia local: el reporte aparece al momento, sin esperar red.
    try {
      const cached = await this.service.cachedGet(this.reportId());
      if (cached) {
        this.report.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.report.set(await this.service.get(this.reportId()));
    } catch {
      if (!this.report()) this.error.set('No se pudo cargar el reporte');
    } finally {
      this.loading.set(false);
    }
  }

  protected date = formatReportedDate;
}
