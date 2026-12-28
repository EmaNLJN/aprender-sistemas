import { PROJECT_MILESTONES, milestoneId } from '../../../entities/guide';
import type { RouteMarkKind } from './usage-types';

export type OptionOwner = 'exercise' | 'world' | 'workshop' | 'step';

export interface ContentTitles {
  exercise(id: string): string;
  test(exerciseId: string, testKey: string): string;
  world(id: string): string;
  workshop(id: string): string;
  routeItem(kind: RouteMarkKind, key: string): string;
  option(owner: OptionOwner, ownerId: string, option: number): string;
}

interface OptionsSource {
  readonly options: readonly string[];
}

export interface ExerciseTitleSource {
  readonly id: string;
  readonly title: string;
  readonly tests: readonly { readonly id: string; readonly label: string }[];
  readonly prediction: OptionsSource;
}

export interface WorldTitleSource {
  readonly id: string;
  readonly title: string;
  readonly checkpoint: OptionsSource;
}

export interface WorkshopTitleSource {
  readonly id: string;
  readonly title?: unknown;
  readonly prediction: OptionsSource;
}

export interface StepTitleSource {
  readonly id: string;
  readonly title: string;
  readonly quiz: OptionsSource;
}

export interface TitleSource {
  readonly essentials: Readonly<Record<string, readonly ExerciseTitleSource[]>>;
  readonly lab: Readonly<Record<string, readonly ExerciseTitleSource[]>>;
  readonly quests: Readonly<Record<string, readonly ExerciseTitleSource[]>>;
  readonly cores: Readonly<Record<string, readonly ExerciseTitleSource[]>>;
  readonly campaign: Readonly<Record<string, readonly WorldTitleSource[]>>;
  readonly workshops: Readonly<Record<string, readonly WorkshopTitleSource[]>>;
  readonly guide: {
    readonly resources: readonly { readonly id: string; readonly title: string }[];
    readonly tracks: Readonly<
      Record<
        string,
        { readonly modules: readonly { readonly steps: readonly StepTitleSource[] }[] }
      >
    >;
  };
}

interface Titled {
  readonly title: string;
  readonly options: readonly string[];
}

interface TitledExercise extends Titled {
  readonly tests: ReadonlyMap<string, string>;
}

const GUIDE_LANGUAGES = ['rust', 'go'] as const;
const EMPTY_SOURCE: TitleSource = {
  essentials: {},
  lab: {},
  quests: {},
  cores: {},
  campaign: {},
  workshops: {},
  guide: { resources: [], tracks: {} },
};

function listsOf<T>(groups: Readonly<Record<string, readonly T[]>>): T[] {
  return Object.values(groups).flat();
}

function exercisesOf(source: TitleSource): Map<string, TitledExercise> {
  const all = [source.essentials, source.lab, source.quests, source.cores].flatMap(listsOf);
  return new Map(
    all.map((exercise): [string, TitledExercise] => [
      exercise.id,
      {
        title: exercise.title,
        options: exercise.prediction.options,
        tests: new Map(exercise.tests.map((test): [string, string] => [test.id, test.label])),
      },
    ]),
  );
}

function stepsOf(source: TitleSource): Map<string, Titled> {
  const steps = Object.values(source.guide.tracks).flatMap((track) =>
    track.modules.flatMap((module) => module.steps),
  );
  return new Map(
    steps.map((step): [string, Titled] => [
      step.id,
      { title: step.title, options: step.quiz.options },
    ]),
  );
}

function milestoneTitles(): Map<string, string> {
  return new Map(
    GUIDE_LANGUAGES.flatMap((language) =>
      PROJECT_MILESTONES.map((milestone): [string, string] => [
        milestoneId(language, milestone),
        milestone.title,
      ]),
    ),
  );
}

export function buildContentTitles(source: TitleSource): ContentTitles {
  const exercises = exercisesOf(source);
  const worlds = new Map(
    listsOf(source.campaign).map((world): [string, Titled] => [
      world.id,
      { title: world.title, options: world.checkpoint.options },
    ]),
  );
  const workshops = new Map(
    listsOf(source.workshops).map((workshop): [string, Titled] => [
      workshop.id,
      {
        title: typeof workshop.title === 'string' ? workshop.title : workshop.id,
        options: workshop.prediction.options,
      },
    ]),
  );
  const steps = stepsOf(source);
  const owners: Readonly<Record<OptionOwner, ReadonlyMap<string, Titled>>> = {
    exercise: exercises,
    world: worlds,
    workshop: workshops,
    step: steps,
  };
  const routeItems: Readonly<Record<RouteMarkKind, ReadonlyMap<string, string>>> = {
    step: new Map([...steps].map(([id, step]): [string, string] => [id, step.title])),
    milestone: milestoneTitles(),
    favorite: new Map(
      source.guide.resources.map((resource): [string, string] => [resource.id, resource.title]),
    ),
  };
  return {
    exercise: (id) => exercises.get(id)?.title ?? id,
    test: (exerciseId, testKey) => exercises.get(exerciseId)?.tests.get(testKey) ?? testKey,
    world: (id) => worlds.get(id)?.title ?? id,
    workshop: (id) => workshops.get(id)?.title ?? id,
    routeItem: (kind, key) => routeItems[kind].get(key) ?? key,
    option: (owner, ownerId, option) =>
      owners[owner].get(ownerId)?.options[option] ?? `Opción ${option + 1}`,
  };
}

export const ID_TITLES: ContentTitles = buildContentTitles(EMPTY_SOURCE);

export function lazyTitles(source: () => TitleSource): () => ContentTitles {
  let titles: ContentTitles | null = null;
  return () => {
    titles ??= buildContentTitles(source());
    return titles;
  };
}
