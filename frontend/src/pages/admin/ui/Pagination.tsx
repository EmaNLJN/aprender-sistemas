import type { PageMeta } from '../model/types';

interface PaginationProps {
  readonly meta: PageMeta;
  readonly noun: string;
  onPage(page: number): void;
}

const Pagination = ({ meta, noun, onPage }: PaginationProps) => (
  <nav className="admin-pagination" aria-label={`Páginas de ${noun}`}>
    <button
      type="button"
      className="button secondary small"
      disabled={meta.page <= 1}
      onClick={() => onPage(meta.page - 1)}
    >
      Anterior
    </button>
    <span>
      Página {meta.page} de {meta.lastPage} · {meta.total} {noun}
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
