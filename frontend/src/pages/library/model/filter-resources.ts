import type { GuideResource } from '../../../entities/guide';
import type {
  LibraryCategory,
  LibraryCost,
  LibraryLanguage,
} from '../../../shared/config/url-grammar';
import { normalizeSearchText } from '../../../shared/lib/normalize-search-text';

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

function searchableText(resource: GuideResource): string {
  return normalizeSearchText(
    [
      resource.title,
      resource.description,
      resource.why,
      resource.format,
      ...resource.languages,
    ].join(' '),
  );
}

function matchesLanguage(resource: GuideResource, language: LibraryLanguage): boolean {
  return (
    language === 'all' ||
    resource.languages.includes(language) ||
    resource.languages.includes('both')
  );
}

export function filterResources(
  resources: readonly GuideResource[],
  filters: LibraryFilters,
  favorites: readonly string[],
): GuideResource[] {
  const needle = normalizeSearchText(filters.query.trim());
  return resources.filter(
    (resource) =>
      (needle === '' || searchableText(resource).includes(needle)) &&
      matchesLanguage(resource, filters.language) &&
      (filters.category === 'all' || resource.category === filters.category) &&
      (filters.cost === 'all' || resource.cost === filters.cost) &&
      (!filters.favoritesOnly || favorites.includes(resource.id)),
  );
}
