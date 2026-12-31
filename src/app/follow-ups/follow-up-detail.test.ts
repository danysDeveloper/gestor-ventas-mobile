import { signal } from '@angular/core';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { FollowUpService } from '../core/follow-up.service.ts';
import { mapFollowUp, type FollowUpRow } from '../core/models/follow-up.model.ts';
import { SyncService } from '../core/offline/sync.service.ts';
import { FollowUpDetail } from './follow-up-detail.ts';

const row: FollowUpRow = {
  id: 'f1',
  customer_id: 'c1',
  order_id: null,
  customer_name: 'María López',
  phone: '5555 1234',
  kind: 'postventa',
  subject: 'Camiseta talla M',
  note: 'Preguntar si le quedó bien',
  status: 'pendiente',
  next_contact_date: '2027-01-05',
  created_at: '2026-12-30T10:00:00Z',
  updated_at: '2026-12-30T10:00:00Z',
  deleted_at: null,
};

const followUp = mapFollowUp(row);
const syncStub = { online: signal(true) };

test('muestra los datos del seguimiento', async () => {
  const service = {
    cachedGet: vi.fn(async () => followUp),
    get: vi.fn(async () => followUp),
  };
  await render(FollowUpDetail, {
    inputs: { followUpId: 'f1' },
    providers: [
      { provide: FollowUpService, useValue: service },
      { provide: SyncService, useValue: syncStub },
    ],
  });

  expect(await screen.findByText('María López')).toBeTruthy();
  expect(screen.getByText('Postventa')).toBeTruthy();
  expect(screen.getByText('Pendiente')).toBeTruthy();
  expect(screen.getByText('5555 1234')).toBeTruthy();
  expect(screen.getByText('Camiseta talla M')).toBeTruthy();
  expect(screen.getByText('Preguntar si le quedó bien')).toBeTruthy();
  expect(screen.getByText('05/01/2027')).toBeTruthy();
});

test('marca como resuelto y llama setStatus', async () => {
  const service = {
    cachedGet: vi.fn(async () => followUp),
    get: vi.fn(async () => followUp),
    setStatus: vi.fn(async () => ({ ...followUp, status: 'resuelto' as const })),
  };
  await render(FollowUpDetail, {
    inputs: { followUpId: 'f1' },
    providers: [
      { provide: FollowUpService, useValue: service },
      { provide: SyncService, useValue: syncStub },
    ],
  });

  await screen.findByText('María López');
  await userEvent.setup().press(screen.getByTestId('follow-up-status-resuelto'));

  expect(service.setStatus).toHaveBeenCalledWith('f1', 'resuelto');
  expect(await screen.findByText('Resuelto')).toBeTruthy();
});

test('editar abre el formulario precargado', async () => {
  const service = {
    cachedGet: vi.fn(async () => followUp),
    get: vi.fn(async () => followUp),
  };
  await render(FollowUpDetail, {
    inputs: { followUpId: 'f1' },
    providers: [
      { provide: FollowUpService, useValue: service },
      { provide: SyncService, useValue: syncStub },
    ],
  });

  await screen.findByText('María López');
  await userEvent.setup().press(screen.getByTestId('edit-follow-up'));

  expect(screen.getByText('Editar seguimiento')).toBeTruthy();
});

test('eliminar pide confirmación y borra al confirmar', async () => {
  const service = {
    cachedGet: vi.fn(async () => followUp),
    get: vi.fn(async () => followUp),
    remove: vi.fn(async () => undefined),
  };
  await render(FollowUpDetail, {
    inputs: { followUpId: 'f1' },
    providers: [
      { provide: FollowUpService, useValue: service },
      { provide: SyncService, useValue: syncStub },
    ],
  });

  const user = userEvent.setup();
  await screen.findByText('María López');
  await user.press(screen.getByTestId('delete-follow-up'));
  expect(service.remove).not.toHaveBeenCalled();
  await user.press(screen.getByTestId('delete-confirm'));

  expect(service.remove).toHaveBeenCalledWith('f1');
});

test('muestra el error de carga', async () => {
  const service = {
    cachedGet: vi.fn(async () => null),
    get: vi.fn(async () => Promise.reject(new Error('sin red'))),
  };
  await render(FollowUpDetail, {
    inputs: { followUpId: 'f1' },
    providers: [
      { provide: FollowUpService, useValue: service },
      { provide: SyncService, useValue: syncStub },
    ],
  });

  expect(await screen.findByText('No se pudo cargar el seguimiento')).toBeTruthy();
});
