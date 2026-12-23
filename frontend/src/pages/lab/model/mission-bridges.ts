import type { CampaignLinkAccess } from '../../../entities/campaign/bridge';
import type { AttemptPermission, DerivedWorld } from '../../../entities/campaign';
import type { Exercise, ExerciseLanguage } from '../../../entities/exercise';
import type { WorkshopExerciseRole } from '../../../entities/systems-workshop/bridge';
import type { LabWorkshop, MissionLink } from './types';

export interface CampaignWorlds {
  getWorlds(language: string): readonly DerivedWorld[];
  canAttempt(id: string, language: string): AttemptPermission;
}

export interface WorkshopProgress {
  get(id: string, language: string): { progress: { code: boolean } };
}

export interface CampaignContextView {
  kind: 'campaign';
  href: string;
  title: string;
  points: number;
  code: boolean;
  prediction: boolean;
}

export interface WorkshopContextView {
  kind: 'workshop';
  href: string;
  title: string;
  role: WorkshopExerciseRole;
  verified: boolean;
}

export type MissionContextView = CampaignContextView | WorkshopContextView;

interface ExerciseRef {
  id: string;
  language: string;
}

export const campaignLock: (
  campaign: CampaignWorlds,
  link: MissionLink,
  exercise: ExerciseRef,
) => CampaignLinkAccess | null = () => {
  throw new Error('not implemented');
};

export const navigationList: (
  exercises: readonly Exercise[],
  byId: ReadonlyMap<string, Exercise>,
  sources: { workshops: readonly LabWorkshop[]; campaign: CampaignWorlds },
  link: MissionLink,
  language: ExerciseLanguage,
  selectedId: string,
) => Exercise[] = () => {
  throw new Error('not implemented');
};

export const finishHref: (link: MissionLink, language: ExerciseLanguage) => string | null = () => {
  throw new Error('not implemented');
};

export const backLabel: (link: MissionLink) => 'Volver al taller' | 'Volver al mapa' = () => {
  throw new Error('not implemented');
};

export const missionContext: (
  sources: {
    workshops: readonly LabWorkshop[];
    progress: WorkshopProgress;
    campaign: CampaignWorlds;
  },
  link: MissionLink,
  exercise: ExerciseRef,
) => MissionContextView | null = () => {
  throw new Error('not implemented');
};
