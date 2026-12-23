import { useState } from 'react';
import { DEFAULT_LIBRARY_FILTERS, type LibraryFilters } from './filter-resources';

export type LibraryFiltersChange = Partial<LibraryFilters> | null;

const useLibraryFilters = (
  initialFilters: LibraryFilters,
  onFiltersChange: (filters: LibraryFilters) => void,
): [LibraryFilters, (change: LibraryFiltersChange) => void] => {
  const [filters, setFilters] = useState(initialFilters);
  const changeFilters = (change: LibraryFiltersChange) => {
    const next = change === null ? DEFAULT_LIBRARY_FILTERS : { ...filters, ...change };
    setFilters(next);
    onFiltersChange(next);
  };
  return [filters, changeFilters];
};

export default useLibraryFilters;
