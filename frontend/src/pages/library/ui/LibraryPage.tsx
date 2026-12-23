import type { FunctionComponent } from 'react';
import type { GuideResource } from '../../../entities/guide';
import type { LibraryFilters } from '../model/filter-resources';

interface LibraryPageProps {
  resources: GuideResource[];
  initialFilters: LibraryFilters;
  onFiltersChange: (filters: LibraryFilters) => void;
}

const LibraryPage: FunctionComponent<LibraryPageProps> = () => null;

export default LibraryPage;
