import {
  campaignLinkAccess,
  campaignMissionContext,
  type CampaignLinkAccess,
} from '../../../entities/campaign/bridge';
import type { AttemptPermission, DerivedWorld } from '../../../entities/campaign';
import type { Exercise, ExerciseLanguage } from '../../../entities/exercise';
import {
  workshopExerciseRole,
  workshopMissionIds,
  workshopReturnTarget,
  type WorkshopExerciseRole,
} from '../../../entities/systems-workshop/bridge';
import { workshopReturnHref, worldHref } from '../../../shared/config/url-grammar';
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

export function campaignLock(
  campaign: CampaignWorlds,
  link: MissionLink,
  exercise: ExerciseRef,
): CampaignLinkAccess | null {
  if (!link.world) return null;
  const access = campaignLinkAccess(
    campaign.getWorlds(exercise.language),
    link.world,
    exercise.id,
    campaign.canAttempt(exercise.id, exercise.language),
  );
  return access.allowed ? null : access;
}

function workshopOf(workshops: readonly LabWorkshop[], id: string | null): LabWorkshop | undefined {
  return workshops.find((workshop) => workshop.id === id);
}

export function navigationList(
  exercises: readonly Exercise[],
  byId: ReadonlyMap<string, Exercise>,
  sources: { workshops: readonly LabWorkshop[]; campaign: CampaignWorlds },
  link: MissionLink,
  language: ExerciseLanguage,
  selectedId: string,
): Exercise[] {
  const toExercises = (ids: readonly string[]) =>
    ids.map((id) => byId.get(id)).filter((exercise) => exercise !== undefined);
  const workshopIds = link.workshop
    ? workshopMissionIds(workshopOf(sources.workshops, link.workshop), language)
    : [];
  if (workshopIds.includes(selectedId)) return toExercises(workshopIds);
  const world = link.world
    ? sources.campaign.getWorlds(language).find((candidate) => candidate.id === link.world)
    : undefined;
  if (world) return toExercises(world.missionIds);
  return exercises.filter((exercise) => exercise.language === language);
}

export function finishHref(link: MissionLink, language: ExerciseLanguage): string | null {
  if (link.workshop) return workshopReturnHref(workshopReturnTarget(link.workshop, language));
  if (link.world) return worldHref(link.world);
  return null;
}

export function backLabel(link: MissionLink): 'Volver al taller' | 'Volver al mapa' {
  return link.workshop !== null ? 'Volver al taller' : 'Volver al mapa';
}

export function missionContext(
  sources: {
    workshops: readonly LabWorkshop[];
    progress: WorkshopProgress;
    campaign: CampaignWorlds;
  },
  link: MissionLink,
  exercise: ExerciseRef,
): MissionContextView | null {
  const workshop = workshopOf(sources.workshops, link.workshop);
  const role = workshopExerciseRole(workshop, exercise.id, exercise.language);
  if (role && workshop && link.workshop !== null) {
    return {
      kind: 'workshop',
      href: workshopReturnHref(workshopReturnTarget(link.workshop, exercise.language)),
      title: workshop.title,
      role,
      verified: sources.progress.get(link.workshop, exercise.language).progress.code,
    };
  }
  if (!link.world) return null;
  const context = campaignMissionContext(
    sources.campaign.getWorlds(exercise.language),
    link.world,
    exercise.id,
  );
  if (!context) return null;
  return {
    kind: 'campaign',
    href: worldHref(context.worldId),
    title: context.worldTitle,
    points: context.points,
    code: context.code,
    prediction: context.prediction,
  };
}
