import { parseAsBoolean, parseAsString, parseAsStringLiteral } from 'nuqs';
import {
  LIBRARY_CATEGORIES,
  LIBRARY_COSTS,
  LIBRARY_LANGUAGES,
  LIBRARY_QUERY_KEYS,
} from '../../../shared/config/url-grammar';

export const libraryFilterParsers = {
  query: parseAsString.withDefault(''),
  language: parseAsStringLiteral(LIBRARY_LANGUAGES).withDefault('all'),
  cost: parseAsStringLiteral(LIBRARY_COSTS).withDefault('all'),
  category: parseAsStringLiteral(LIBRARY_CATEGORIES).withDefault('all'),
  favoritesOnly: parseAsBoolean.withDefault(false),
};

export const libraryFilterOptions = {
  history: 'replace',
  urlKeys: LIBRARY_QUERY_KEYS,
} as const;
