/**
 * Modelo de reportes de estafadores para la app móvil (solo lectura).
 * Copia reducida de la web: normalización de teléfonos, búsqueda y mapeo.
 */

export interface Scammer {
  id: string;
  name: string;
  phones: string[];
  phonesNormalized: string[];
  address?: string;
  details?: string;
  reportedBy?: string;
  /** Fecha del reporte 'YYYY-MM-DD'. */
  reportedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScammerRow {
  id: string;
  name: string;
  phones: string[] | null;
  phones_normalized: string[] | null;
  address: string | null;
  details: string | null;
  reported_by: string | null;
  reported_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

/** Quita separadores y el prefijo de país cubano `53`. Idempotente. */
export function normalizePhone(raw: string): string {
  let value = raw.replace(/[\s\-().]/g, '');
  if (value.startsWith('+')) value = value.slice(1);
  if (/^53\d{8}$/.test(value)) value = value.slice(2);
  return value;
}

/** Normaliza, descarta vacíos y deduplica manteniendo el orden. */
export function normalizePhones(phones: readonly string[]): string[] {
  const result: string[] = [];
  for (const phone of phones) {
    const normalized = normalizePhone(phone);
    if (normalized && !result.includes(normalized)) result.push(normalized);
  }
  return result;
}

/** Valida 'YYYY-MM-DD' y lo muestra como dd/mm/aaaa; si no, «—». */
export function formatReportedDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '—';
  const [year, month, day] = value.split('-');
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) {
    return '—';
  }
  return `${day}/${month}/${year}`;
}

/**
 * Busca por texto en nombre, dirección, detalles y quién reportó.
 * Si la consulta es solo dígitos, busca también en los teléfonos.
 */
export function matchesScammerQuery(scammer: Scammer, query: string): boolean {
  const text = query.trim().toLowerCase();
  if (!text) return true;

  const fields = [scammer.name, scammer.address, scammer.details, scammer.reportedBy];
  if (fields.some((field) => (field ?? '').toLowerCase().includes(text))) return true;

  const phoneQuery = normalizePhone(text);
  return /^\d+$/.test(phoneQuery)
    ? scammer.phonesNormalized.some((phone) => phone.includes(phoneQuery))
    : false;
}

function optionalText(value: string | null): string | undefined {
  const trimmed = value?.trim() ?? '';
  return trimmed ? trimmed : undefined;
}

export function mapScammer(row: ScammerRow): Scammer {
  return {
    id: row.id,
    name: row.name,
    phones: row.phones ?? [],
    phonesNormalized: row.phones_normalized ?? [],
    address: optionalText(row.address),
    details: optionalText(row.details),
    reportedBy: optionalText(row.reported_by),
    reportedAt: row.reported_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
