import type { GuideResource } from '../../../entities/guide';
import { costLabel, favoriteLabel, languageLabel } from '../model/resource-labels';

interface ResourceCardProps {
  resource: GuideResource;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  registerFavoriteButton: (id: string, node: HTMLButtonElement) => () => void;
}

const ResourceCard = ({
  resource,
  isFavorite,
  onToggleFavorite,
  registerFavoriteButton,
}: ResourceCardProps) => (
  <article className="resource-card">
    <div className="resource-top">
      <div className="resource-tags">
        <span className={resource.featured ? 'pill accent' : 'pill'}>
          {languageLabel(resource.languages)}
        </span>
        <span className="pill">{costLabel(resource.cost)}</span>
        {resource.featured && <span className="pill accent">Elegido para vos</span>}
      </div>
      <button
        ref={(node) => {
          if (!node) return;
          return registerFavoriteButton(resource.id, node);
        }}
        className="favorite-button"
        aria-label={favoriteLabel(resource.title, isFavorite)}
        aria-pressed={isFavorite}
        onClick={() => onToggleFavorite(resource.id)}
      >
        {isFavorite ? '★' : '☆'}
      </button>
    </div>
    <h2>{resource.title}</h2>
    <div className="resource-format">{resource.format}</div>
    <p>{resource.description}</p>
    <p className="resource-fit">
      <strong>Para vos:</strong>
      {` ${resource.why}`}
    </p>
    <details>
      <summary>Antes de empezar</summary>
      <p>{resource.caveat}</p>
    </details>
    <a className="resource-link" href={resource.url} target="_blank" rel="noopener noreferrer">
      {'Explorar recurso '}
      <span aria-hidden="true">↗</span>
      <span className="sr-only" />
    </a>
  </article>
);

export default ResourceCard;
