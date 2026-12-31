import { expect, test } from 'vitest';
import {
  formatFollowUpDate,
  isValidFollowUpDate,
  isOverdue,
  mapFollowUp,
  matchesFollowUpQuery,
  sortFollowUps,
  toFollowUpRow,
  type FollowUpRow,
} from './follow-up.model.ts';

const row: FollowUpRow = {
  id: 'f1',
  customer_id: 'c1',
  order_id: null,
  customer_name: 'María López',
  phone: '+53 5555 1234',
  kind: 'postventa',
  subject: 'Camiseta talla M',
  note: '  Preguntar si le quedó bien  ',
  status: 'pendiente',
  next_contact_date: '2027-01-05',
  created_at: '2026-12-30T10:00:00Z',
  updated_at: '2026-12-30T10:00:00Z',
  deleted_at: null,
};

test('mapea la fila y recorta textos vacíos', () => {
  const followUp = mapFollowUp({ ...row, subject: '   ', order_id: '' });

  expect(followUp.customerId).toBe('c1');
  expect(followUp.orderId).toBeUndefined();
  expect(followUp.subject).toBeUndefined();
  expect(followUp.note).toBe('Preguntar si le quedó bien');
  expect(followUp.deletedAt).toBeUndefined();
});

test('valida y formatea fechas de próximo contacto', () => {
  expect(isValidFollowUpDate('2027-01-05')).toBe(true);
  expect(isValidFollowUpDate('2027-02-30')).toBe(false);
  expect(formatFollowUpDate('2027-01-05')).toBe('05/01/2027');
  expect(formatFollowUpDate(undefined)).toBe('—');
  expect(formatFollowUpDate('')).toBe('—');
});

test('isOverdue solo para activos con fecha anterior a hoy', () => {
  const today = '2027-01-05';
  expect(isOverdue({ status: 'pendiente', nextContactDate: '2027-01-04' }, today)).toBe(true);
  expect(isOverdue({ status: 'contactado', nextContactDate: '2027-01-05' }, today)).toBe(false);
  expect(isOverdue({ status: 'resuelto', nextContactDate: '2027-01-04' }, today)).toBe(false);
  expect(isOverdue({ status: 'pendiente' }, today)).toBe(false);
});

test('busca por cliente, motivo, nota y teléfono', () => {
  const followUp = mapFollowUp(row);

  expect(matchesFollowUpQuery(followUp, '')).toBe(true);
  expect(matchesFollowUpQuery(followUp, 'maría')).toBe(true);
  expect(matchesFollowUpQuery(followUp, 'camiseta')).toBe(true);
  expect(matchesFollowUpQuery(followUp, 'quedó bien')).toBe(true);
  expect(matchesFollowUpQuery(followUp, '+53 5555 1234')).toBe(true);
  expect(matchesFollowUpQuery(followUp, '5555')).toBe(true);
  expect(matchesFollowUpQuery(followUp, 'otra cosa')).toBe(false);
});

test('ordena activos primero y por próximo contacto', () => {
  const base = mapFollowUp(row);
  const list = [
    { ...base, id: 'resuelto', status: 'resuelto' as const },
    { ...base, id: 'sin-fecha', nextContactDate: undefined },
    { ...base, id: 'tarde', nextContactDate: '2027-02-01' },
    { ...base, id: 'pronto', nextContactDate: '2027-01-01' },
  ];

  expect(sortFollowUps(list).map((f) => f.id)).toEqual(['pronto', 'tarde', 'sin-fecha', 'resuelto']);
});

test('toFollowUpRow recorta y vacía opcionales a null', () => {
  expect(
    toFollowUpRow({
      orderId: 'o1',
      customerName: '  Ana ',
      phone: '',
      kind: 'encargo',
      subject: ' Pieza ',
      status: 'contactado',
      nextContactDate: '',
    }),
  ).toEqual({
    customer_id: null,
    order_id: 'o1',
    customer_name: 'Ana',
    phone: null,
    kind: 'encargo',
    subject: 'Pieza',
    note: null,
    status: 'contactado',
    next_contact_date: null,
  });
});
