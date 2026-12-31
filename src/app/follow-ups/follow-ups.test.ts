import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { FollowUpService } from '../core/follow-up.service.ts';
import { mapFollowUp, type FollowUpRow } from '../core/models/follow-up.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { FollowUps } from './follow-ups.ts';

function row(overrides: Partial<FollowUpRow> = {}): FollowUpRow {
  return {
    id: 'f1',
    customer_id: null,
    order_id: null,
    customer_name: 'María López',
    phone: '5555 1234',
    kind: 'postventa',
    subject: 'Camiseta talla M',
    note: null,
    status: 'pendiente',
    next_contact_date: '2020-01-01',
    created_at: '2026-12-30T10:00:00Z',
    updated_at: '2026-12-30T10:00:00Z',
    deleted_at: null,
    ...overrides,
  };
}

const syncStub = { online: () => true };

test('muestra cliente, motivo, teléfono, estado y vencido', async () => {
  const service = {
    cached: vi.fn(async () => []),
    list: vi.fn(async () => [mapFollowUp(row())]),
  };
  await render(FollowUps, {
    providers: [
      { provide: FollowUpService, useValue: service },
      { provide: SyncService, useValue: syncStub },
    ],
  });

  expect(await screen.findByText('María López')).toBeTruthy();
  expect(screen.getByText('Camiseta talla M')).toBeTruthy();
  expect(screen.getByText('5555 1234')).toBeTruthy();
  // El chip de filtro y la etiqueta de estado de la fila dicen «Pendiente».
  expect(screen.getAllByText('Pendiente').length).toBeGreaterThan(1);
  expect(screen.getByText('Vencido')).toBeTruthy();
  expect(screen.getByText('Postventa · Contactar el 01/01/2020')).toBeTruthy();
});

test('la búsqueda y el filtro por estado filtran la lista', async () => {
  const service = {
    cached: vi.fn(async () => []),
    list: vi.fn(async () => [
      mapFollowUp(row()),
      mapFollowUp(
        row({
          id: 'f2',
          customer_name: 'Juan Pérez',
          subject: 'Pieza de repuesto',
          phone: '6666 0000',
          kind: 'encargo',
          status: 'resuelto',
          next_contact_date: null,
        }),
      ),
    ]),
  };
  await render(FollowUps, {
    providers: [
      { provide: FollowUpService, useValue: service },
      { provide: SyncService, useValue: syncStub },
    ],
  });

  await screen.findByText('Juan Pérez');
  const user = userEvent.setup();

  await user.press(screen.getByTestId('chip-resuelto'));
  expect(screen.getByText('Juan Pérez')).toBeTruthy();
  expect(screen.queryByText('María López')).toBeNull();

  await user.press(screen.getByTestId('chip-todos'));
  await user.type(screen.getByTestId('follow-up-search'), 'camiseta');
  expect(screen.getByText('María López')).toBeTruthy();
  expect(screen.queryByText('Juan Pérez')).toBeNull();
});

test('informa cuando no hay seguimientos', async () => {
  const service = { cached: vi.fn(async () => []), list: vi.fn(async () => []) };
  await render(FollowUps, {
    providers: [
      { provide: FollowUpService, useValue: service },
      { provide: SyncService, useValue: syncStub },
    ],
  });

  expect(await screen.findByText('No hay seguimientos')).toBeTruthy();
});

test('«+ Nuevo» abre el formulario de seguimiento', async () => {
  const service = { cached: vi.fn(async () => []), list: vi.fn(async () => []) };
  await render(FollowUps, {
    providers: [
      { provide: FollowUpService, useValue: service },
      { provide: SyncService, useValue: syncStub },
    ],
  });

  await userEvent.setup().press(await screen.findByTestId('new-follow-up'));
  expect(screen.getByText('Nuevo seguimiento')).toBeTruthy();
});
