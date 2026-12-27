import type { GuideLanguage } from '../../entities/guide';
import type { View } from '../../shared/config/url-grammar';
import type { Content } from '../content/content';

export type MenuCounts = Readonly<Partial<Record<View, number>>>;

function countAll(groups: Readonly<Record<string, readonly unknown[]>>): number {
  return Object.values(groups).flat().length;
}

export function menuCounts(
  content: Pick<
    Content,
    'campaign' | 'workshops' | 'essentials' | 'lab' | 'quests' | 'cores' | 'guide'
  >,
  language: GuideLanguage,
): MenuCounts {
  return {
    campana: content.campaign[language].length,
    sistemas: countAll(content.workshops),
    laboratorio:
      countAll(content.essentials) +
      countAll(content.lab) +
      countAll(content.quests) +
      countAll(content.cores),
    biblioteca: content.guide.resources.length,
  };
}
