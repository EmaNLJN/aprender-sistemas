import { counted } from '../../../../../../shared/lib/counted';

export interface Browser {
  // From the first page to the one that is open now.
  readonly pages: readonly string[];
  readonly story: string;
}

export const PAGES = ['recetas', 'mapa', 'radio'] as const;

export const FIRST_PAGE: Browser = {
  pages: ['portada'],
  story: 'Estás en portada. Es la única página del historial.',
};

export const openPage = ({ pages }: Browser, page: string): Browser => ({
  pages: [...pages, page],
  story: `Abriste ${page}: va arriba de todo. Ya son ${pages.length + 1} páginas.`,
});

export function goBack({ pages }: Browser): Browser {
  if (pages.length === 1) return { pages, story: `No hay a dónde volver: sólo queda ${pages[0]}.` };
  const left = pages.slice(0, -1);
  return {
    pages: left,
    story: `Salió ${pages[pages.length - 1]}. Quedaste en ${left[left.length - 1]}. ${
      left.length === 1 ? 'Queda' : 'Quedan'
    } ${counted(left.length, 'página', 'páginas')}.`,
  };
}
