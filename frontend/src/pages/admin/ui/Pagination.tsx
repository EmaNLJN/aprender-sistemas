import type { PageMeta } from '../model/types';

export interface Noun {
  readonly one: string;
  readonly many: string;
}

interface PaginationProps {
  readonly meta: PageMeta;
  readonly noun: Noun;
  onPage(page: number): void;
}

const Pagination = ({ meta, noun, onPage }: PaginationProps) => (
  <nav className="admin-pagination" aria-label={`Páginas de ${noun.many}`}>
    <button
      type="button"
      className="button secondary small"
      disabled={meta.page <= 1}
      onClick={() => onPage(meta.page - 1)}
    >
      Anterior
    </button>
    <span>
      {`Página ${meta.page} de ${meta.lastPage} · ${meta.total} ${meta.total === 1 ? noun.one : noun.many}`}
    </span>
    <button
      type="button"
      className="button secondary small"
      disabled={meta.page >= meta.lastPage}
      onClick={() => onPage(meta.page + 1)}
    >
      Siguiente
    </button>
  </nav>
);

export default Pagination;
