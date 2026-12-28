import { catalogLabel } from './usage-labels';
import type { CatalogStats, CurriculumFilters } from './usage-types';

export type CurriculumTable = 'catalogs' | 'exercises' | 'worlds' | 'workshops' | 'route';
type FilterKey = keyof CurriculumFilters;

const FILTER_KEYS: readonly FilterKey[] = ['catalog', 'language', 'level'];
const FILTER_NAMES: Readonly<Record<FilterKey, string>> = {
  catalog: 'catálogo',
  language: 'lenguaje',
  level: 'nivel',
};
const APPLIES_TO: Readonly<Record<FilterKey, readonly CurriculumTable[]>> = {
  catalog: ['catalogs', 'exercises'],
  language: ['catalogs', 'exercises', 'worlds', 'workshops'],
  level: ['catalogs', 'exercises', 'worlds', 'workshops'],
};
export const UNFILTERED_TABLE = 'Los filtros elegidos no cambian esta tabla.';

function joined(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} y ${names.at(-1) ?? ''}`;
}

export function hasFilters(filters: CurriculumFilters): boolean {
  return FILTER_KEYS.some((key) => filters[key] !== '');
}

export function filterNote(table: CurriculumTable, filters: CurriculumFilters): string | undefined {
  const active = FILTER_KEYS.filter((key) => filters[key] !== '');
  if (active.length === 0) return undefined;
  const applying = active.filter((key) => APPLIES_TO[key].includes(table));
  if (applying.length === 0) return UNFILTERED_TABLE;
  return `Filtrada por ${joined(applying.map((key) => FILTER_NAMES[key]))}.`;
}

export function withCatalogsOf(
  known: readonly string[],
  catalogs: readonly CatalogStats[],
): readonly string[] {
  const all = new Set([...known, ...catalogs.map(({ catalog }) => catalog)]);
  return all.size === known.length ? known : [...all];
}

export function catalogOptions(
  codes: readonly string[],
): { readonly value: string; readonly label: string }[] {
  const options = codes.map((code) => ({ value: code, label: catalogLabel(code) }));
  return [{ value: '', label: 'Todos' }, ...options];
}
