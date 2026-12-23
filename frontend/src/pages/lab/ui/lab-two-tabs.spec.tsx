import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from 'zustand';
import type { Exercise } from '../../../entities/exercise';

const KEY = 'taller-laboratorio-v1';
const tabs = vi.hoisted(() => ({
  saved: new Map<string, string>(),
  current: null as unknown,
}));

vi.mock('../model/mission-engines', async () => ({
  saveLab: () => (tabs.current as { save(): boolean }).save(),
  syncAfterPrediction: vi.fn(),
}));
vi.mock('../../../entities/exercise', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../entities/exercise')>();
  return {
    ...original,
    get labStore() {
      return tabs.current;
    },
  };
});

const { createLabStore } = await import('../../../entities/exercise');
const { default: HintsPanel } = await import('./exercise/HintsPanel');
const { default: PredictionCard } = await import('./exercise/PredictionCard');

const exercise = (id: string) =>
  ({
    id,
    language: 'rust',
    tests: [{ id: 't1' }, { id: 't2' }, { id: 't3' }],
    hints: ['Primera.', 'Segunda.', 'Tercera.'],
    solution: 'fn main() {}',
    review: { success: 'Bien.', pitfall: 'Cuidado.' },
    prediction: {
      question: '¿Qué pasa?',
      options: ['Una', 'Otra'],
      answer: 1,
      explanation: 'Por eso.',
    },
  }) as unknown as Exercise;
const catalog = {
  byId: new Map(['rust-01', 'rust-02', 'rust-06'].map((id) => [id, exercise(id)])),
};
const storage = {
  getItem: (key: string) => tabs.saved.get(key) ?? null,
  setItem: (key: string, value: string) => void tabs.saved.set(key, value),
  removeItem: (key: string) => void tabs.saved.delete(key),
};
const proof = {
  solvedAt: 100,
  result: {
    code: 'solución de A',
    success: true,
    stdout: '',
    stderr: '',
    transportError: false,
    customTest: '',
    customPassed: false,
    time: 1,
    tests: ['t1', 't2', 't3'].map((id) => ({ id, passed: true })),
  },
};

function openTab() {
  const store = createLabStore();
  store.open(catalog, { storage });
  return store;
}
const stored = () => JSON.parse(tabs.saved.get(KEY) ?? '{}');

function showRust02(store: ReturnType<typeof openTab>) {
  tabs.current = store;
  const record = (store.getProgress().records['rust-02'] ??= {});
  // Like LabPage, draws the panels again on every change of the store.
  const Panels = () => {
    useStore(store.changes, (state) => state.revision);
    return (
      <>
        <PredictionCard exercise={exercise('rust-02')} record={record} notify={() => undefined} />
        <HintsPanel
          exercise={exercise('rust-02')}
          record={record}
          onLoadSolution={() => undefined}
        />
      </>
    );
  };
  render(<Panels />);
}

describe('two tabs over the same storage (lab-state-check scenarios of spec 021, FR-019)', () => {
  beforeEach(() => {
    tabs.saved.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('a stale tab keeps the other tab progress and its own consecutive saves', async () => {
    const user = userEvent.setup();
    const tabA = openTab();
    const tabB = openTab();
    tabA.applyImport(tabA.planImport({ version: 1, records: { 'rust-01': proof } }));
    showRust02(tabB);

    await user.click(screen.getByRole('button', { name: 'Otra' }));
    await user.click(screen.getByRole('button', { name: 'Dame una pista' }));

    expect(stored().records['rust-01'].solvedAt).toBe(100);
    expect(stored().records['rust-02']).toMatchObject({
      prediction: 1,
      hints: 1,
    });
  });

  it('a lossy text from the other tab keeps the known solved exercise and leaves a backup', async () => {
    const user = userEvent.setup();
    const tab = openTab();
    const otherTabText = JSON.stringify({
      version: 1,
      records: {
        'rust-06': proof,
        'rust-999': { draft: 'ejercicio desconocido' },
      },
      selected: {},
    });
    tabs.saved.set(KEY, otherTabText);
    showRust02(tab);

    await user.click(screen.getByRole('button', { name: 'Dame una pista' }));

    expect(stored().records['rust-06'].solvedAt).toBe(100);
    expect('rust-999' in stored().records).toBe(false);
    expect(tabs.saved.get(`${KEY}:respaldo`)).toBe(otherTabText);
  });

  it('the merge happens in place, so a record held across the merging save keeps mutating', async () => {
    const user = userEvent.setup();
    const tabA = openTab();
    const tabB = openTab();
    showRust02(tabB);
    tabA.applyImport(tabA.planImport({ version: 1, records: { 'rust-01': proof } }));

    await user.click(screen.getByRole('button', { name: 'Otra' }));
    await user.click(screen.getByRole('button', { name: 'Dame una pista' }));
    await user.click(screen.getByRole('button', { name: 'Otra pista' }));

    expect(stored().records['rust-01'].solvedAt).toBe(100);
    expect(stored().records['rust-02']).toMatchObject({
      prediction: 1,
      hints: 2,
    });
  });
});
