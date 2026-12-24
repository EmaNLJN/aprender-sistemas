import type { ApiFailure } from '../../../shared/api/http';
import type { AdminOutcome, ListPage } from '../model/types';

export type LoadPage<Q, T> = (query: Q, signal: AbortSignal) => Promise<AdminOutcome<ListPage<T>>>;

export interface PagedList<Q, T> {
  readonly query: Q;
  readonly page: ListPage<T> | null;
  readonly failure: ApiFailure | null;
  readonly loading: boolean;
  readonly waiting: boolean;
  search(query: Q): void;
  reload(): void;
  replace(item: T): void;
  remove(id: number): void;
}

interface Paged {
  readonly page: number;
}

interface Identified {
  readonly id: number;
}

const usePagedList: <Q extends Paged, T extends Identified>(
  load: LoadPage<Q, T>,
  initialQuery: Q,
  ownId: number,
) => PagedList<Q, T> = () => {
  throw new Error('not implemented');
};

export default usePagedList;
