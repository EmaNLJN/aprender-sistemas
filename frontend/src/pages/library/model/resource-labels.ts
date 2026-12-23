import type { GuideResource } from '../../../entities/guide';

export const languageLabel: (languages: GuideResource['languages']) => string = () => {
  throw new Error('not implemented');
};
export const costLabel: (cost: GuideResource['cost']) => string = () => {
  throw new Error('not implemented');
};
export const favoriteLabel: (title: string, isFavorite: boolean) => string = () => {
  throw new Error('not implemented');
};
export const resultsLabel: (shown: number, total: number) => string = () => {
  throw new Error('not implemented');
};
