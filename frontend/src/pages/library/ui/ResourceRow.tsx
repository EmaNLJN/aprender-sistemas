import type { GuideResource } from '../../../entities/guide';
import { costLabel, favoriteLabel, languageLabel } from '../model/resource-labels';
import ResourceBook from './ResourceBook';

interface ResourceRowProps {
  resource: GuideResource;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  registerFavoriteButton: (id: string, node: HTMLButtonElement) => () => void;
}

const ResourceRow = ({
  resource,
  isFavorite,
  onToggleFavorite,
  registerFavoriteButton,
}: ResourceRowProps) => (
  <article className="library-row">
    <ResourceBook category={resource.category} />
    <div className="library-name">
      <h2>{resource.title}</h2>
      <p>{resource.format}</p>
      <div className="library-facts">
        <span>{languageLabel(resource.languages)}</span>
        <span>{costLabel(resource.cost)}</span>
        {resource.featured && <span className="library-featured">Elegido para vos</span>}
      </div>
    </div>
    <button
      ref={(node) => {
        if (!node) return;
        return registerFavoriteButton(resource.id, node);
      }}
      className="library-favorite"
      aria-label={favoriteLabel(resource.title, isFavorite)}
      aria-pressed={isFavorite}
      onClick={() => onToggleFavorite(resource.id)}
    >
      {isFavorite ? '★' : '☆'}
    </button>
    <div className="library-about">
      <p>{resource.description}</p>
      <p className="library-fit">
        <strong>Para vos:</strong>
        {` ${resource.why}`}
      </p>
      <div className="library-more">
        <details>
          <summary>Antes de empezar</summary>
          <p>{resource.caveat}</p>
        </details>
        <a className="library-link" href={resource.url} target="_blank" rel="noopener noreferrer">
          Explorar recurso
          <span className="sr-only" />
        </a>
      </div>
    </div>
  </article>
);

export default ResourceRow;
