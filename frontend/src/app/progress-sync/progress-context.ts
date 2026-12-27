import {
  LANGUAGES,
  type Language,
  type ProgressContext,
  type ProgressSnapshot,
} from '../../features/progress-sync';
import { sha256Hex } from '../../shared/lib/sha256-hex';
import type { Content } from '../content/content';

interface IdentifiedStep {
  readonly id?: unknown;
}

export function createProgressContext(
  content: Content,
  contentVersion: string,
  blankSnapshot: () => ProgressSnapshot,
  milestoneIds: readonly string[],
): ProgressContext {
  const exercises = new Map(
    [
      ...Object.values(content.essentials),
      ...Object.values(content.lab),
      ...Object.values(content.quests),
      ...Object.values(content.cores),
    ]
      .flat()
      .map((exercise) => [exercise.id, exercise]),
  );
  const worlds = new Map(
    Object.values(content.campaign)
      .flat()
      .map((world) => [world.id, world]),
  );
  const missions = new Set(
    [...worlds.values()].flatMap((world) => [
      ...world.trainingIds,
      ...world.challengeIds,
      world.bossId,
    ]),
  );
  const workshops = new Map(
    Object.values(content.workshops)
      .flat()
      .map((workshop) => [workshop.id, workshop]),
  );
  const guideSteps = new Set(
    Object.values(content.guide.tracks).flatMap((track) =>
      track.modules.flatMap((module) => module.steps.map((step) => step.id)),
    ),
  );
  const resources = new Set(content.guide.resources.map((resource) => resource.id));
  const starterHashes = new Map<string, string>();

  const knowsWorkshop = (workshopId: string, language: Language): boolean =>
    typeof workshops.get(workshopId)?.code[language] === 'string';
  const stepKeys = (workshopId: string, language: Language): string[] =>
    knowsWorkshop(workshopId, language)
      ? (workshops.get(workshopId)?.steps ?? []).map((step) => String((step as IdentifiedStep).id))
      : [];

  return {
    contentVersion,
    blankSnapshot,
    knowsExercise: (exerciseId) => exercises.has(exerciseId),
    knowsCampaignMission: (exerciseId) => missions.has(exerciseId),
    knowsWorld: (worldId) => worlds.has(worldId),
    knowsGuideStep: (stepId) => guideSteps.has(stepId),
    knowsGuideResource: (resourceId) => resources.has(resourceId),
    knowsMilestone: (itemKey) => milestoneIds.includes(itemKey),
    workshopsBuiltOn: (exerciseId) =>
      [...workshops.values()].flatMap((workshop) =>
        LANGUAGES.filter((language) => workshop.code[language] === exerciseId).map((language) => ({
          workshopId: workshop.id,
          language,
        })),
      ),
    knowsWorkshop,
    knowsObjective: (workshopId, language, objectiveKey) =>
      knowsWorkshop(workshopId, language) &&
      (workshops.get(workshopId)?.objectives ?? []).some(
        (objective) => objective.id === objectiveKey,
      ),
    stepKeyAt: (workshopId, language, position) => stepKeys(workshopId, language)[position] ?? null,
    stepPositionOf: (workshopId, language, stepKey) => {
      const position = stepKeys(workshopId, language).indexOf(stepKey);
      return position === -1 ? null : position;
    },
    starterHashOf(exerciseId) {
      const exercise = exercises.get(exerciseId);
      if (exercise === undefined) return null;
      const known = starterHashes.get(exerciseId);
      if (known !== undefined) return known;
      const hash = sha256Hex(JSON.stringify(exercise.starter));
      starterHashes.set(exerciseId, hash);
      return hash;
    },
    predictionAnswerOf: (exerciseId) => exercises.get(exerciseId)?.prediction.answer ?? null,
    checkpointAnswerOf: (worldId) => worlds.get(worldId)?.checkpoint.answer ?? null,
    workshopAnswerOf: (workshopId, language) =>
      knowsWorkshop(workshopId, language)
        ? (workshops.get(workshopId)?.prediction.answer ?? null)
        : null,
  };
}
