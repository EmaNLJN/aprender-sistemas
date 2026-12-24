import type { InviteEntry, IssuedLink } from './types';

export const RESULT_TITLE = 'Resultado';
export const LINKS_WARNING =
  'Copiá los enlaces ahora: no se vuelven a mostrar. Si perdés uno, generá otro con «Reenviar»; el anterior deja de valer.';

export const entryText: (entry: InviteEntry) => string = () => {
  throw new Error('not implemented');
};

export const linksOf: (entries: readonly InviteEntry[]) => IssuedLink[] = () => {
  throw new Error('not implemented');
};

export const copyAllText: (links: readonly IssuedLink[]) => string = () => {
  throw new Error('not implemented');
};
