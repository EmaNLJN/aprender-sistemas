import type { ReactNode } from 'react';
import type { PagedList } from '../lib/use-paged-list';
import { reactionTo } from '../model/react-to-failure';
import FailureNotice from './FailureNotice';
import Pagination, { type Noun } from './Pagination';

export interface ListTexts {
  readonly loading: string;
  readonly failed: string;
  readonly empty: string;
  readonly noun: Noun;
}

interface ListViewProps<Q extends { readonly page: number }, T> {
  readonly list: PagedList<Q, T>;
  readonly texts: ListTexts;
  onClear(): void;
  children(items: readonly T[]): ReactNode;
}

const ListView = <Q extends { readonly page: number }, T>({
  list,
  texts,
  onClear,
  children,
}: ListViewProps<Q, T>) => {
  if (list.failure !== null) {
    const reaction = reactionTo(list.failure, texts.failed);
    return (
      <FailureNotice
        failure={reaction.kind === 'show' ? reaction.description : null}
        lead={texts.failed}
        takeFocus={false}
      >
        <button
          type="button"
          className="button secondary"
          disabled={list.waiting}
          onClick={list.reload}
        >
          Reintentar
        </button>
      </FailureNotice>
    );
  }
  if (list.page === null) return <p>{texts.loading}</p>;
  if (list.page.items.length === 0) {
    return (
      <div className="admin-empty">
        <p>{texts.empty}</p>
        <button type="button" className="button secondary" onClick={onClear}>
          Limpiar los filtros
        </button>
      </div>
    );
  }
  return (
    <>
      {children(list.page.items)}
      <Pagination
        meta={list.page.meta}
        noun={texts.noun}
        onPage={(page) => list.search({ ...list.query, page })}
      />
    </>
  );
};

export default ListView;
