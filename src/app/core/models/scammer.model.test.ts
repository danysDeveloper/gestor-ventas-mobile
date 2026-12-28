import { expect, test } from 'vitest';
import {
  formatReportedDate,
  mapScammer,
  matchesScammerQuery,
  normalizePhone,
  normalizePhones,
  type ScammerRow,
} from './scammer.model.ts';

const row: ScammerRow = {
  id: 'r1',
  name: 'Juan Pérez',
  phones: ['+53 5555 1234'],
  phones_normalized: ['55551234'],
  address: 'Calle 1, Vedado',
  details: 'No pagó el pedido',
  reported_by: 'Ana',
  reported_at: '2026-02-03',
  created_at: '2026-02-03T10:00:00Z',
  updated_at: '2026-02-03T10:00:00Z',
  deleted_at: null,
};

test('normaliza teléfonos cubanos y deduplica', () => {
  expect(normalizePhone('+53 5555-1234')).toBe('55551234');
  expect(normalizePhone('(07) 5555.1234')).toBe('0755551234');
  expect(normalizePhones(['+53 5555 1234', '5555 1234', ''])).toEqual(['55551234']);
});

test('mapea el reporte y recorta textos vacíos', () => {
  const report = mapScammer({ ...row, details: '  ' });

  expect(report.name).toBe('Juan Pérez');
  expect(report.phones).toEqual(['+53 5555 1234']);
  expect(report.details).toBeUndefined();
  expect(report.reportedBy).toBe('Ana');
});

test('formatea la fecha del reporte', () => {
  expect(formatReportedDate('2026-02-03')).toBe('03/02/2026');
  expect(formatReportedDate('2026-02-30')).toBe('—');
  expect(formatReportedDate('')).toBe('—');
});

test('busca por texto y por teléfono', () => {
  const report = mapScammer(row);

  expect(matchesScammerQuery(report, '')).toBe(true);
  expect(matchesScammerQuery(report, 'juan')).toBe(true);
  expect(matchesScammerQuery(report, 'vedado')).toBe(true);
  expect(matchesScammerQuery(report, 'no pagó')).toBe(true);
  expect(matchesScammerQuery(report, 'ana')).toBe(true);
  expect(matchesScammerQuery(report, '5555')).toBe(true);
  expect(matchesScammerQuery(report, 'otra cosa')).toBe(false);
});
