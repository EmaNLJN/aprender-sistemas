import type { FunctionComponent } from 'react';
import type { GuideResource } from '../../../entities/guide';

interface ResourceCardProps {
  resource: GuideResource;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
}

const ResourceCard: FunctionComponent<ResourceCardProps> = () => null;

export default ResourceCard;
