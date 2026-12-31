import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { ScrollView, Text, View } from '@ng-native/components';
import { FollowUpService } from '../core/follow-up.service.ts';
import {
  FOLLOW_UP_KINDS,
  FOLLOW_UP_KIND_LABELS,
  FOLLOW_UP_STATUSES,
  FOLLOW_UP_STATUS_LABELS,
  isValidFollowUpDate,
  type FollowUp,
  type FollowUpInput,
  type FollowUpKind,
  type FollowUpPrefill,
  type FollowUpStatus,
} from '../core/models/follow-up.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { ChoiceField, type ChoiceOption } from '../ui/choice-field.ts';
import { FormActions } from '../ui/form-actions.ts';
import { FormField } from '../ui/form-field.ts';

const KIND_OPTIONS: readonly ChoiceOption[] = FOLLOW_UP_KINDS.map((kind) => ({
  key: kind,
  label: FOLLOW_UP_KIND_LABELS[kind],
}));

const STATUS_OPTIONS: readonly ChoiceOption[] = FOLLOW_UP_STATUSES.map((status) => ({
  key: status,
  label: FOLLOW_UP_STATUS_LABELS[status],
}));

/** Alta y edición de un seguimiento (postventa o encargo). */
@Component({
  selector: 'app-follow-up-form',
  imports: [ChoiceField, FormActions, FormField, ScrollView, Text, View],
  template: `
    <scroll-view class="body">
      <view class="inner">
        <text class="title">{{ followUp() ? 'Editar seguimiento' : 'Nuevo seguimiento' }}</text>

        <app-form-field
          label="Cliente"
          [required]="true"
          testID="followup-customer"
          [value]="customerName()"
          (changed)="customerName.set($event)"
        />
        <app-form-field
          label="Teléfono"
          keyboardType="phone-pad"
          testID="followup-phone"
          placeholder="Opcional"
          [value]="phone()"
          (changed)="phone.set($event)"
        />

        <app-choice-field
          label="Tipo"
          testID="followup-kind"
          [options]="kinds"
          [selected]="kind()"
          (select)="kind.set($any($event))"
        />
        <app-choice-field
          label="Estado"
          testID="followup-status"
          [options]="statuses"
          [selected]="status()"
          (select)="status.set($any($event))"
        />

        <app-form-field
          label="Qué compró / qué busca"
          testID="followup-subject"
          placeholder="Ej. Camiseta talla M"
          [value]="subject()"
          (changed)="subject.set($event)"
        />
        <app-form-field
          label="Nota"
          [multiline]="true"
          testID="followup-note"
          placeholder="Detalles para el contacto"
          [value]="note()"
          (changed)="note.set($event)"
        />
        <app-form-field
          label="Próximo contacto"
          testID="followup-next"
          placeholder="AAAA-MM-DD"
          hint="Opcional. Formato AAAA-MM-DD"
          [value]="nextContactDate()"
          (changed)="nextContactDate.set($event)"
        />

        <app-form-actions
          testID="followup-form"
          [submitLabel]="followUp() ? 'Guardar cambios' : 'Crear'"
          [busy]="busy()"
          [error]="error()"
          (cancel)="cancel.emit()"
          (submit)="save()"
        />
      </view>
    </scroll-view>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .body {
      flex: 1;
    }
    .inner {
      gap: 12px;
      padding: 4px 16px 28px;
    }
    .title {
      color: #26201c;
      font-size: 20px;
      font-weight: 700;
    }
  `,
})
export class FollowUpForm implements OnInit {
  private readonly followUps = inject(FollowUpService);
  private readonly sync = inject(SyncService);

  /** Seguimiento a editar; null = crear. */
  readonly followUp = input<FollowUp | null>(null);
  /** Datos para crear desde un pedido o un cliente. */
  readonly prefill = input<FollowUpPrefill | null>(null);

  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly kinds = KIND_OPTIONS;
  protected readonly statuses = STATUS_OPTIONS;

  protected readonly customerName = signal('');
  protected readonly phone = signal('');
  protected readonly kind = signal<FollowUpKind>('postventa');
  protected readonly status = signal<FollowUpStatus>('pendiente');
  protected readonly subject = signal('');
  protected readonly note = signal('');
  protected readonly nextContactDate = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    const existing = this.followUp();
    const prefill = this.prefill();
    this.customerName.set(existing?.customerName ?? prefill?.customerName ?? '');
    this.phone.set(existing?.phone ?? prefill?.phone ?? '');
    this.kind.set(existing?.kind ?? prefill?.kind ?? 'postventa');
    this.status.set(existing?.status ?? 'pendiente');
    this.subject.set(existing?.subject ?? prefill?.subject ?? '');
    this.note.set(existing?.note ?? '');
    this.nextContactDate.set(existing?.nextContactDate ?? '');
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.error.set(null);

    const customerName = this.customerName().trim();
    if (!customerName) {
      this.error.set('El nombre del cliente es obligatorio');
      return;
    }
    const nextContactDate = this.nextContactDate().trim();
    if (nextContactDate && !isValidFollowUpDate(nextContactDate)) {
      this.error.set('La fecha de próximo contacto no es válida (usa AAAA-MM-DD)');
      return;
    }
    if (!this.sync.online()) {
      this.error.set('Necesitas conexión para guardar');
      return;
    }

    const existing = this.followUp();
    const prefill = this.prefill();
    const input: FollowUpInput = {
      customerId: existing?.customerId ?? prefill?.customerId,
      orderId: existing?.orderId ?? prefill?.orderId,
      customerName,
      phone: this.phone().trim() || undefined,
      kind: this.kind(),
      subject: this.subject().trim() || undefined,
      note: this.note().trim() || undefined,
      status: this.status(),
      nextContactDate: nextContactDate || undefined,
    };

    this.busy.set(true);
    try {
      if (existing) await this.followUps.update(existing.id, input);
      else await this.followUps.create(input);
      this.saved.emit();
    } catch {
      this.error.set('No se pudo guardar el seguimiento. Revisa los datos y la conexión.');
    } finally {
      this.busy.set(false);
    }
  }
}
