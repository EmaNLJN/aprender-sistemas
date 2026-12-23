import type { LibraryFilters } from './filter-resources';

export type LibraryFiltersChange = Partial<LibraryFilters> | null;

const useLibraryFilters: (
  initialFilters: LibraryFilters,
  onFiltersChange: (filters: LibraryFilters) => void,
) => [LibraryFilters, (change: LibraryFiltersChange) => void] = () => {
  throw new Error('not implemented');
};

export default useLibraryFilters;
