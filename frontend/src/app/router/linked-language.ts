import type { GuideLanguage } from '../../entities/guide';
import { isLinkLanguage, readLinkQuery, type Route } from '../../shared/config/url-grammar';

export interface LinkedLanguageCatalog {
  readonly worlds: Readonly<Record<GuideLanguage, readonly { readonly id: string }[]>>;
  exerciseLanguage(id: string): GuideLanguage | undefined;
}

// Go first: it wins when both languages have the world.
const LANGUAGES: readonly GuideLanguage[] = ['go', 'rust'];

export function linkedLanguage(
  view: Route,
  search: string,
  catalog: LinkedLanguageCatalog,
): GuideLanguage | null {
  const query = readLinkQuery(search);
  if (view === 'sistemas') return isLinkLanguage(query.language) ? query.language : null;
  if (view === 'campana') {
    const owns = (language: GuideLanguage): boolean =>
      catalog.worlds[language].some((world) => world.id === query.world);
    return LANGUAGES.find(owns) ?? null;
  }
  if (view === 'laboratorio' && query.exercise !== null)
    return catalog.exerciseLanguage(query.exercise) ?? null;
  return null;
}
