import { render, screen } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { mapScammer } from '../core/models/scammer.model.ts';
import { ScammerService } from '../core/scammer.service.ts';
import { ScammerDetail } from './scammer-detail.ts';

const report = mapScammer({
  id: 'r1',
  name: 'Juan Pérez',
  phones: ['5555 1234', '7777 0000'],
  phones_normalized: ['55551234', '77770000'],
  address: 'Calle 1, Vedado',
  details: 'No pagó el pedido',
  reported_by: 'Ana',
  reported_at: '2026-02-03',
  created_at: '2026-02-03T10:00:00Z',
  updated_at: '2026-02-03T10:00:00Z',
  deleted_at: null,
});

test('muestra teléfonos, dirección, detalles y autor', async () => {
  const service = { get: vi.fn(async () => report) };
  await render(ScammerDetail, {
    inputs: { reportId: 'r1' },
    providers: [{ provide: ScammerService, useValue: service }],
  });

  expect(await screen.findByText('Juan Pérez')).toBeTruthy();
  expect(screen.getByText('Reportado el 03/02/2026')).toBeTruthy();
  expect(screen.getByText('5555 1234')).toBeTruthy();
  expect(screen.getByText('7777 0000')).toBeTruthy();
  expect(screen.getByText('Calle 1, Vedado')).toBeTruthy();
  expect(screen.getByText('No pagó el pedido')).toBeTruthy();
  expect(screen.getByText('Ana')).toBeTruthy();
});

test('muestra el error de carga', async () => {
  const service = { get: vi.fn(async () => Promise.reject(new Error('sin red'))) };
  await render(ScammerDetail, {
    inputs: { reportId: 'r1' },
    providers: [{ provide: ScammerService, useValue: service }],
  });

  expect(await screen.findByText('No se pudo cargar el reporte')).toBeTruthy();
});
