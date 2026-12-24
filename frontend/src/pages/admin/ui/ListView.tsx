import type { ReactNode, RefObject } from 'react';
import useListFocus from '../lib/use-list-focus';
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
  readonly titleRef: RefObject<HTMLElement | null>;
  onClear(): void;
  children(items: readonly T[]): ReactNode;
}

const ListBody = <Q extends { readonly page: number }, T>({
  list,
  texts,
  onClear,
  children,
}: Omit<ListViewProps<Q, T>, 'titleRef'>) => {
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
  const loading = <p className="admin-loading">{list.loading ? texts.loading : null}</p>;
  if (list.page === null) return loading;
  if (list.page.items.length === 0) {
    if (list.loading) return loading;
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
      {loading}
      {children(list.page.items)}
      <Pagination
        meta={list.page.meta}
        noun={texts.noun}
        onPage={(page) => list.search({ ...list.query, page })}
      />
    </>
  );
};

const ListView = <Q extends { readonly page: number }, T>({
  titleRef,
  ...props
}: ListViewProps<Q, T>) => {
  const focus = useListFocus(titleRef, props.list.returns);
  return (
    <div className="admin-section" {...focus}>
      <ListBody {...props} />
    </div>
  );
};

export default ListView;
