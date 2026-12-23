import type { FunctionComponent, RefObject } from 'react';
import type { LibraryFilters } from '../model/filter-resources';

interface LibraryFiltersBarProps {
  filters: LibraryFilters;
  searchRef: RefObject<HTMLInputElement | null>;
  onChange: (change: Partial<LibraryFilters>) => void;
}

const LibraryFiltersBar: FunctionComponent<LibraryFiltersBarProps> = () => null;

export default LibraryFiltersBar;
