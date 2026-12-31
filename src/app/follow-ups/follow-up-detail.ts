import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { Pressable, ScrollView, Text, View } from '@ng-native/components';
import { FollowUpService } from '../core/follow-up.service.ts';
import {
  FOLLOW_UP_KIND_LABELS,
  FOLLOW_UP_STATUS_LABELS,
  formatFollowUpDate,
  isOverdue,
  todayIso,
  type FollowUp,
  type FollowUpStatus,
} from '../core/models/follow-up.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { StatusPill, type PillTone } from '../ui/status-pill.ts';
import { FollowUpForm } from './follow-up-form.ts';

/** Detalle de un seguimiento: datos, cambio de estado, edición y borrado. */
@Component({
  selector: 'app-follow-up-detail',
  imports: [FollowUpForm, LoadingState, Pressable, ScrollView, StatusPill, Text, View],
  template: `
    @if (editing(); as item) {
      <app-follow-up-form
        [followUp]="item"
        (saved)="closeEdit()"
        (cancel)="editing.set(null)"
      />
    } @else {
      <view class="top">
        <pressable class="back" accessibilityRole="button" (press)="back.emit()">
          <text class="back-label">Volver</text>
        </pressable>
        @if (!sync.online()) {
          <text class="offline">Sin conexión</text>
        }
      </view>

      @if (loading()) {
        <app-loading-state />
      } @else if (error()) {
        <view class="state">
          <text class="error-text">{{ error() }}</text>
          <pressable class="retry" accessibilityRole="button" (press)="load()">
            <text class="retry-label">Reintentar</text>
          </pressable>
        </view>
      } @else if (followUp(); as data) {
        <scroll-view class="body">
          <view class="body-inner">
            <text class="name">{{ data.customerName }}</text>
            <view class="tags">
              <app-status-pill [label]="kindLabel(data)" tone="primary" />
              <app-status-pill [label]="statusLabel(data)" [tone]="tone(data)" />
              @if (overdue(data)) {
                <app-status-pill label="Vencido" tone="danger" />
              }
            </view>

            <view class="block">
              <text class="block-title">Teléfono</text>
              <text class="line">{{ data.phone ?? '—' }}</text>
            </view>
            <view class="block">
              <text class="block-title">Qué compró / qué busca</text>
              <text class="line">{{ data.subject ?? '—' }}</text>
            </view>
            @if (data.note; as note) {
              <view class="block">
                <text class="block-title">Nota</text>
                <text class="line">{{ note }}</text>
              </view>
            }
            <view class="block">
              <text class="block-title">Próximo contacto</text>
              <text class="line">{{ nextText(data) }}</text>
            </view>

            @if (actions().length > 0) {
              <view class="actions">
                <text class="actions-title">Cambiar estado</text>
                @for (next of actions(); track next.status) {
                  <pressable
                    class="action"
                    accessibilityRole="button"
                    [testID]="'follow-up-status-' + next.status"
                    (press)="changeStatus(next.status)"
                  >
                    <text class="action-label">{{ next.label }}</text>
                  </pressable>
                }
              </view>
            }

            <view class="secondary">
              <pressable
                class="edit"
                accessibilityRole="button"
                testID="edit-follow-up"
                (press)="editing.set(data)"
              >
                <text class="edit-label">Editar</text>
              </pressable>
              <pressable
                class="remove"
                accessibilityRole="button"
                testID="delete-follow-up"
                (press)="confirmingDelete.set(true)"
              >
                <text class="remove-label">Eliminar</text>
              </pressable>
            </view>

            @if (confirmingDelete()) {
              <view class="confirm">
                <text class="confirm-text">¿Eliminar este seguimiento?</text>
                <view class="confirm-row">
                  <pressable
                    class="cancel"
                    accessibilityRole="button"
                    testID="delete-cancel"
                    (press)="confirmingDelete.set(false)"
                  >
                    <text class="cancel-label">Cancelar</text>
                  </pressable>
                  <pressable
                    class="confirm-delete"
                    accessibilityRole="button"
                    testID="delete-confirm"
                    (press)="remove(data)"
                  >
                    <text class="confirm-delete-label">Eliminar</text>
                  </pressable>
                </view>
              </view>
            }

            @if (saved()) {
              <text class="saved-note">Estado guardado.</text>
            }
          </view>
        </scroll-view>
      } @else {
        <view class="state">
          <text class="empty">No se encontró el seguimiento</text>
        </view>
      }
    }
  `,
  styles: `
    :host {
      flex: 1;
      background-color: #f4efe9;
    }
    .top {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 8px 16px;
    }
    .back {
      padding: 8px 12px;
      border-radius: 8px;
      background-color: #fffaf6;
    }
    .back-label {
      color: #9d3b2d;
      font-size: 15px;
      font-weight: 600;
    }
    .offline {
      color: #b3352b;
      font-size: 13px;
    }
    .state {
      align-items: center;
      gap: 12px;
      padding: 24px;
    }
    .error-text {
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
    .tags {
      flex-direction: row;
      flex-wrap: wrap;
      gap: 6px;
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
    .actions {
      gap: 8px;
      margin-top: 16px;
    }
    .actions-title {
      color: #6b615c;
      font-size: 14px;
    }
    .action {
      align-items: center;
      padding: 12px;
      border-radius: 8px;
      background-color: #9d3b2d;
    }
    .action-label {
      color: #ffffff;
      font-size: 15px;
      font-weight: 600;
    }
    .secondary {
      flex-direction: row;
      gap: 10px;
      margin-top: 16px;
    }
    .edit,
    .remove {
      flex: 1;
      align-items: center;
      padding: 12px;
      border-radius: 10px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .edit-label {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .remove-label {
      color: #b3352b;
      font-size: 15px;
      font-weight: 600;
    }
    .confirm {
      gap: 8px;
      margin-top: 12px;
      padding: 14px;
      border-radius: 12px;
      background-color: #f7e3e0;
    }
    .confirm-text {
      color: #26201c;
      font-size: 14px;
      font-weight: 600;
    }
    .confirm-row {
      flex-direction: row;
      gap: 10px;
    }
    .cancel {
      flex: 1;
      align-items: center;
      padding: 11px;
      border-radius: 10px;
      background-color: #fffaf6;
    }
    .cancel-label {
      color: #6b615c;
      font-size: 14px;
      font-weight: 600;
    }
    .confirm-delete {
      flex: 1;
      align-items: center;
      padding: 11px;
      border-radius: 10px;
      background-color: #b3352b;
    }
    .confirm-delete-label {
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
    }
    .saved-note {
      margin-top: 10px;
      color: #6b615c;
      font-size: 13px;
    }
  `,
})
export class FollowUpDetail implements OnInit {
  private readonly service = inject(FollowUpService);
  protected readonly sync = inject(SyncService);

  readonly followUpId = input.required<string>();
  readonly back = output<void>();

  protected readonly followUp = signal<FollowUp | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly editing = signal<FollowUp | null>(null);
  protected readonly confirmingDelete = signal(false);
  protected readonly saved = signal(false);
  private readonly today = todayIso();

  /** Cambios de estado disponibles desde el estado actual. */
  protected readonly actions = computed<{ status: FollowUpStatus; label: string }[]>(() => {
    const data = this.followUp();
    if (!data) return [];
    if (data.status === 'pendiente') {
      return [
        { status: 'contactado', label: 'Marcar contactado' },
        { status: 'resuelto', label: 'Marcar resuelto' },
      ];
    }
    if (data.status === 'contactado') {
      return [
        { status: 'resuelto', label: 'Marcar resuelto' },
        { status: 'pendiente', label: 'Volver a pendiente' },
      ];
    }
    return [{ status: 'pendiente', label: 'Reabrir (pendiente)' }];
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    // Primero la copia local: el seguimiento aparece al momento, sin esperar red.
    try {
      const cached = await this.service.cachedGet(this.followUpId());
      if (cached) {
        this.followUp.set(cached);
        this.loading.set(false);
      }
    } catch {
      // Sin copia local: se intenta con la red.
    }
    // Después se sincroniza en segundo plano y se refresca lo que cambió.
    try {
      this.followUp.set(await this.service.get(this.followUpId()));
    } catch {
      if (!this.followUp()) this.error.set('No se pudo cargar el seguimiento');
    } finally {
      this.loading.set(false);
    }
  }

  protected async closeEdit(): Promise<void> {
    this.editing.set(null);
    await this.load();
  }

  protected async changeStatus(status: FollowUpStatus): Promise<void> {
    const data = this.followUp();
    if (!data || data.status === status) return;
    this.error.set(null);
    try {
      this.followUp.set(await this.service.setStatus(data.id, status));
      this.saved.set(true);
    } catch {
      this.error.set('No se pudo guardar el cambio. Revisa la conexión.');
    }
  }

  protected async remove(data: FollowUp): Promise<void> {
    this.error.set(null);
    try {
      await this.service.remove(data.id);
      this.back.emit();
    } catch {
      this.confirmingDelete.set(false);
      this.error.set('No se pudo eliminar el seguimiento. Revisa la conexión.');
    }
  }

  protected kindLabel(item: FollowUp): string {
    return FOLLOW_UP_KIND_LABELS[item.kind];
  }

  protected statusLabel(item: FollowUp): string {
    return FOLLOW_UP_STATUS_LABELS[item.status];
  }

  protected nextText(item: FollowUp): string {
    const date = formatFollowUpDate(item.nextContactDate);
    return date === '—' ? 'Sin fecha' : date;
  }

  protected overdue(item: FollowUp): boolean {
    return isOverdue(item, this.today);
  }

  protected tone(item: FollowUp): PillTone {
    if (item.status === 'resuelto') return 'success';
    if (item.status === 'contactado') return 'info';
    return 'warning';
  }
}
