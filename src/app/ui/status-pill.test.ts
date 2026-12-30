import { render, screen } from '@ng-native/testing';
import { expect, test } from 'vitest';
import { StatusPill } from './status-pill.ts';

/** Una regla de la hoja de estilos que el transform compila para el componente. */
interface CompiledRule {
  compounds: { classes: string[] }[];
  declarations: Record<string, unknown>;
}

/** Declaraciones compiladas del bloque de una sola clase (`.success`, `.info`…). */
function declarationsFor(cls: string): Record<string, unknown> {
  const sheet = (StatusPill as unknown as { ɵnativeStyles?: { rules: CompiledRule[] } })
    .ɵnativeStyles;
  const rule = sheet?.rules.find((entry) =>
    entry.compounds.some((compound) => compound.classes.length === 1 && compound.classes[0] === cls),
  );
  return rule?.declarations ?? {};
}

/** `#ddf4e1` → `rgb(221, 244, 225)`, con el formato en que compila la hoja. */
function rgb(hex: string): string {
  const value = hex.replace('#', '');
  const parts = [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16));
  return `rgb(${parts.join(', ')})`;
}

test('paleta web: success verde, danger rojo e info azul', () => {
  expect(declarationsFor('success')).toMatchObject({
    backgroundColor: rgb('#ddf4e1'),
    color: rgb('#21763c'),
  });
  expect(declarationsFor('danger')).toMatchObject({
    backgroundColor: rgb('#ffe6e3'),
    color: rgb('#be2323'),
  });
  expect(declarationsFor('info')).toMatchObject({
    backgroundColor: rgb('#deefff'),
    color: rgb('#1a609e'),
  });
});

test('neutral, primary y warning no cambian', () => {
  expect(declarationsFor('pill')).toMatchObject({
    backgroundColor: rgb('#efe7e0'),
    color: rgb('#6b615c'),
  });
  expect(declarationsFor('primary')).toMatchObject({
    backgroundColor: rgb('#f6e7e2'),
    color: rgb('#9d3b2d'),
  });
  expect(declarationsFor('warning')).toMatchObject({
    backgroundColor: rgb('#f7ecda'),
    color: rgb('#a8681c'),
  });
});

test('el tono info se renderiza con texto', async () => {
  await render(StatusPill, { inputs: { label: 'Pausado', tone: 'info' } });
  expect(await screen.findByText('Pausado')).toBeTruthy();
});
