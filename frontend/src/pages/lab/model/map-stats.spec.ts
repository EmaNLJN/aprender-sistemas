import { describe, expect, it } from 'vitest';
import { filterStatus } from './map-stats';

const filters = { query: '', dueOnly: false, extraOnly: false, level: 'all' as const };

describe('filterStatus', () => {
  it('counts the visible challenges', () => {
    expect(filterStatus(137, filters)).toBe('137 desafíos visibles.');
  });

  it('names the search whenever there is one (X1)', () => {
    expect(filterStatus(4, { ...filters, query: 'memoria' })).toBe(
      '4 desafíos visibles para tu búsqueda.',
    );
  });

  it('names the extras after the search', () => {
    expect(filterStatus(2, { ...filters, query: 'x', extraOnly: true })).toBe(
      '2 desafíos visibles para tu búsqueda · ampliación Clásicos y sistemas.',
    );
  });
});
