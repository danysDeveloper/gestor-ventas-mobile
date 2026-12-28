/** Ayudas de formulario compartidas por las altas del teléfono. */

/**
 * Texto de un campo numérico a número. Acepta coma decimal.
 * Devuelve `undefined` si está vacío o no es un número.
 */
export function parseNumber(value: string): number | undefined {
  const text = value.trim().replace(',', '.');
  if (!text) return undefined;
  const number = Number(text);
  return Number.isFinite(number) ? number : undefined;
}

/** Fecha de hoy como 'YYYY-MM-DD' en hora local. */
export function todayIso(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
