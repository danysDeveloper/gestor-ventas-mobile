/**
 * Modelo de Seguimiento para la app móvil: clientes que ya compraron
 * (postventa) o que buscan algo (encargo). Copia reducida de la web.
 */

export type FollowUpKind = 'postventa' | 'encargo';

export type FollowUpStatus = 'pendiente' | 'contactado' | 'resuelto';

export const FOLLOW_UP_KINDS: readonly FollowUpKind[] = ['postventa', 'encargo'];
export const FOLLOW_UP_STATUSES: readonly FollowUpStatus[] = [
  'pendiente',
  'contactado',
  'resuelto',
];

export const FOLLOW_UP_KIND_LABELS: Record<FollowUpKind, string> = {
  postventa: 'Postventa',
  encargo: 'Encargo',
};

export const FOLLOW_UP_STATUS_LABELS: Record<FollowUpStatus, string> = {
  pendiente: 'Pendiente',
  contactado: 'Contactado',
  resuelto: 'Resuelto',
};

export interface FollowUp {
  id: string;
  customerId?: string;
  orderId?: string;
  customerName: string;
  phone?: string;
  kind: FollowUpKind;
  /** Qué compró (postventa) o qué busca (encargo). */
  subject?: string;
  note?: string;
  status: FollowUpStatus;
  /** Fecha 'YYYY-MM-DD' del próximo contacto. */
  nextContactDate?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface FollowUpInput {
  customerId?: string;
  orderId?: string;
  customerName: string;
  phone?: string;
  kind: FollowUpKind;
  subject?: string;
  note?: string;
  status: FollowUpStatus;
  nextContactDate?: string;
}

/** Datos para precargar un seguimiento nuevo desde un pedido o un cliente. */
export interface FollowUpPrefill {
  customerId?: string;
  orderId?: string;
  customerName?: string;
  phone?: string;
  kind?: FollowUpKind;
  subject?: string;
}

export interface FollowUpRow {
  id: string;
  customer_id: string | null;
  order_id: string | null;
  customer_name: string;
  phone: string | null;
  kind: FollowUpKind;
  subject: string | null;
  note: string | null;
  status: FollowUpStatus;
  next_contact_date: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function optionalText(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim() ?? '';
  return trimmed ? trimmed : undefined;
}

/** true si `value` es una fecha real en formato 'YYYY-MM-DD'. */
export function isValidFollowUpDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-');
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return (
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day)
  );
}

/** Formatea 'YYYY-MM-DD' como 'dd/mm/aaaa'; vacío o inválido → «—». */
export function formatFollowUpDate(value: string | undefined): string {
  if (!value || !isValidFollowUpDate(value)) return '—';
  const [, month, day] = value.split('-');
  return `${day}/${month}/${value.slice(0, 4)}`;
}

/** Aviso de vencido: activo y con fecha de próximo contacto anterior a hoy. */
export function isOverdue(
  followUp: Pick<FollowUp, 'status' | 'nextContactDate'>,
  todayIso: string,
): boolean {
  if (followUp.status === 'resuelto' || !followUp.nextContactDate) return false;
  return followUp.nextContactDate < todayIso;
}

/** Fecha local de hoy en 'YYYY-MM-DD'. */
export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Busca por texto (cliente, teléfono, qué compró/busca, nota) o por dígitos de teléfono. */
export function matchesFollowUpQuery(followUp: FollowUp, query: string): boolean {
  const text = query.trim().toLowerCase();
  if (!text) return true;
  const fields = [followUp.customerName, followUp.phone, followUp.subject, followUp.note];
  if (fields.some((field) => (field ?? '').toLowerCase().includes(text))) return true;
  const digits = text.replace(/[\s\-().+]/g, '');
  if (!/^\d+$/.test(digits)) return false;
  const phone = (followUp.phone ?? '').replace(/[\s\-().+]/g, '');
  return phone.includes(digits);
}

const STATUS_ORDER: Record<FollowUpStatus, number> = {
  pendiente: 0,
  contactado: 1,
  resuelto: 2,
};

/** Activos primero; dentro de cada estado, próximo contacto más cercano y sin fecha al final. */
export function sortFollowUps(list: readonly FollowUp[]): FollowUp[] {
  return [...list].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      (a.nextContactDate ?? '9999-12-31').localeCompare(b.nextContactDate ?? '9999-12-31') ||
      b.createdAt.localeCompare(a.createdAt),
  );
}

export function mapFollowUp(row: FollowUpRow): FollowUp {
  return {
    id: row.id,
    customerId: optionalText(row.customer_id),
    orderId: optionalText(row.order_id),
    customerName: row.customer_name,
    phone: optionalText(row.phone),
    kind: row.kind,
    subject: optionalText(row.subject),
    note: optionalText(row.note),
    status: row.status,
    nextContactDate: optionalText(row.next_contact_date),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: optionalText(row.deleted_at),
  };
}

/** Convierte un input en columnas snake_case para Supabase (recorta y vacía a null). */
export function toFollowUpRow(input: FollowUpInput): {
  customer_id: string | null;
  order_id: string | null;
  customer_name: string;
  phone: string | null;
  kind: FollowUpKind;
  subject: string | null;
  note: string | null;
  status: FollowUpStatus;
  next_contact_date: string | null;
} {
  const nullable = (value?: string): string | null => {
    const trimmed = value?.trim() ?? '';
    return trimmed ? trimmed : null;
  };
  return {
    customer_id: nullable(input.customerId),
    order_id: nullable(input.orderId),
    customer_name: input.customerName.trim(),
    phone: nullable(input.phone),
    kind: input.kind,
    subject: nullable(input.subject),
    note: nullable(input.note),
    status: input.status,
    next_contact_date: nullable(input.nextContactDate),
  };
}
