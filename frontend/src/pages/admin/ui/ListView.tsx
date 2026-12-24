import type { ReactNode } from 'react';
import type { PagedList } from '../lib/use-paged-list';

export interface ListTexts {
  readonly loading: string;
  readonly failed: string;
  readonly empty: string;
  readonly noun: string;
}

interface ListViewProps<Q extends { readonly page: number }, T> {
  readonly list: PagedList<Q, T>;
  readonly texts: ListTexts;
  onClear(): void;
  children(items: readonly T[]): ReactNode;
}

const ListView: <Q extends { readonly page: number }, T>(
  props: ListViewProps<Q, T>,
) => ReactNode = () => {
  throw new Error('not implemented');
};

export default ListView;
