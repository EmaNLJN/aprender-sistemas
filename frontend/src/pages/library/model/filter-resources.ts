import type { GuideResource } from '../../../entities/guide';
import type {
  LibraryCategory,
  LibraryCost,
  LibraryLanguage,
} from '../../../shared/config/url-grammar';

export interface LibraryFilters {
  query: string;
  language: LibraryLanguage;
  cost: LibraryCost;
  category: LibraryCategory;
  favoritesOnly: boolean;
}

export const DEFAULT_LIBRARY_FILTERS: LibraryFilters = {
  query: '',
  language: 'all',
  cost: 'all',
  category: 'all',
  favoritesOnly: false,
};

export const filterResources: (
  resources: readonly GuideResource[],
  filters: LibraryFilters,
  favorites: readonly string[],
) => GuideResource[] = () => {
  throw new Error('not implemented');
};
