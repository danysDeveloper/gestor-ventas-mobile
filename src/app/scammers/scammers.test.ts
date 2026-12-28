import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { mapScammer, type ScammerRow } from '../core/models/scammer.model.ts';
import { ScammerService } from '../core/scammer.service.ts';
import { Scammers } from './scammers.ts';

function row(overrides: Partial<ScammerRow> = {}): ScammerRow {
  return {
    id: 'r1',
    name: 'Juan Pérez',
    phones: ['5555 1234'],
    phones_normalized: ['55551234'],
    address: 'Calle 1, Vedado',
    details: null,
    reported_by: 'Ana',
    reported_at: '2026-02-03',
    created_at: '2026-02-03T10:00:00Z',
    updated_at: '2026-02-03T10:00:00Z',
    deleted_at: null,
    ...overrides,
  };
}

test('muestra nombre, teléfonos, dirección, autor y fecha', async () => {
  const service = { list: vi.fn(async () => [mapScammer(row())]) };
  await render(Scammers, { providers: [{ provide: ScammerService, useValue: service }] });

  expect(await screen.findByText('Juan Pérez')).toBeTruthy();
  expect(screen.getByText('5555 1234')).toBeTruthy();
  expect(screen.getByText('Calle 1, Vedado')).toBeTruthy();
  expect(screen.getByText('Ana · 03/02/2026')).toBeTruthy();
});

test('la búsqueda filtra por nombre', async () => {
  const service = {
    list: vi.fn(async () => [
      mapScammer(row()),
      mapScammer(row({ id: 'r2', name: 'Marta Ruiz', phones: ['7777 0000'], phones_normalized: ['77770000'] })),
    ]),
  };
  await render(Scammers, { providers: [{ provide: ScammerService, useValue: service }] });

  await screen.findByText('Marta Ruiz');
  await userEvent.setup().type(screen.getByTestId('scammer-search'), 'juan');

  expect(screen.getByText('Juan Pérez')).toBeTruthy();
  expect(screen.queryByText('Marta Ruiz')).toBeNull();
});

test('informa cuando la búsqueda no coincide', async () => {
  const service = { list: vi.fn(async () => [mapScammer(row())]) };
  await render(Scammers, { providers: [{ provide: ScammerService, useValue: service }] });

  await screen.findByText('Juan Pérez');
  await userEvent.setup().type(screen.getByTestId('scammer-search'), 'zzz');

  expect(screen.getByText('No hay reportes que coincidan')).toBeTruthy();
});

test('informa cuando no hay reportes', async () => {
  const service = { list: vi.fn(async () => []) };
  await render(Scammers, { providers: [{ provide: ScammerService, useValue: service }] });

  expect(await screen.findByText('No hay reportes')).toBeTruthy();
});
