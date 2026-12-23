import {
  initialLabExplorerState,
  type LabExplorerState,
  type QuestState,
} from '../../../entities/exercise/explorers';
import {
  exercisePhaseOr,
  type ExercisePhase,
  type LinkQuery,
} from '../../../shared/config/url-grammar';
import type { LevelFilter, MapFilters } from './map-selectors';
import type { MissionLink } from './types';

export type LabMode = 'map' | 'exercise';
export type OwnershipOperation = 'create' | 'move' | 'borrow' | 'clone';

export interface VisualModels {
  readonly ownership: OwnershipOperation;
  readonly sliceCopied: boolean;
  readonly sliceOriginal: number;
  readonly sliceView: number;
  readonly flow: number;
}

export interface LabSession {
  readonly selectedId: string | null;
  readonly mode: LabMode;
  readonly phase: ExercisePhase;
  readonly filters: MapFilters;
  readonly link: MissionLink;
  readonly visual: VisualModels;
  readonly labExplorer: LabExplorerState;
  readonly questExplorers: ReadonlyMap<string, QuestState>;
}

interface CatalogEntry {
  readonly id: string;
  readonly language: string;
}

export interface SessionCatalog {
  readonly exercises: readonly CatalogEntry[];
  readonly byId: ReadonlyMap<string, CatalogEntry>;
}

export const NO_LINK: MissionLink = Object.freeze({ world: null, workshop: null });

const INITIAL_VISUALS: VisualModels = Object.freeze({
  ownership: 'create',
  sliceCopied: false,
  sliceOriginal: 20,
  sliceView: 20,
  flow: 0,
});

export function createLabSession(): LabSession {
  return {
    selectedId: null,
    mode: 'map',
    phase: 'learn',
    filters: { query: '', dueOnly: false, extraOnly: false, level: 'all' },
    link: NO_LINK,
    visual: INITIAL_VISUALS,
    labExplorer: initialLabExplorerState(),
    questExplorers: new Map(),
  };
}

function firstIdOf(catalog: SessionCatalog, language: string): string | null {
  return catalog.exercises.find((exercise) => exercise.language === language)?.id ?? null;
}

export function openLabSession(
  session: LabSession,
  language: string,
  link: LinkQuery,
  catalog: SessionCatalog,
  savedSelection: string | null | undefined,
): LabSession {
  let next = session;
  const current = session.selectedId ? catalog.byId.get(session.selectedId) : undefined;
  if (!session.selectedId || current?.language !== language) {
    next = {
      ...next,
      selectedId: savedSelection || firstIdOf(catalog, language),
      mode: 'map',
      phase: 'learn',
      filters: { ...next.filters, query: '', dueOnly: false },
    };
  }
  const linked = link.exercise === null ? undefined : catalog.byId.get(link.exercise);
  if (linked?.language === language) {
    next = {
      ...next,
      selectedId: linked.id,
      mode: 'exercise',
      phase: exercisePhaseOr(link.phase, 'learn'),
    };
  }
  return {
    ...next,
    link:
      next.mode === 'exercise'
        ? { world: link.missionWorld, workshop: link.missionWorkshop }
        : NO_LINK,
  };
}

export function openExerciseSession(session: LabSession, id: string): LabSession {
  return {
    ...session,
    selectedId: id,
    mode: 'exercise',
    phase: 'learn',
    visual: INITIAL_VISUALS,
    labExplorer: initialLabExplorerState(),
    questExplorers: new Map(),
  };
}

export function showMap(session: LabSession): LabSession {
  return { ...session, mode: 'map', link: NO_LINK };
}

export function choosePhase(session: LabSession, phase: ExercisePhase): LabSession {
  return { ...session, phase };
}

export function clearSelection(session: LabSession): LabSession {
  return { ...session, selectedId: null, mode: 'map', phase: 'learn', link: NO_LINK };
}

export function searchFor(session: LabSession, query: string): LabSession {
  return { ...session, filters: { ...session.filters, query } };
}

export function chooseLevel(session: LabSession, level: LevelFilter): LabSession {
  return { ...session, filters: { ...session.filters, level } };
}

export function toggleDueOnly(session: LabSession): LabSession {
  return { ...session, filters: { ...session.filters, dueOnly: !session.filters.dueOnly } };
}

export function toggleExtraOnly(session: LabSession): LabSession {
  return { ...session, filters: { ...session.filters, extraOnly: !session.filters.extraOnly } };
}

export function clearFilters(session: LabSession): LabSession {
  return {
    ...session,
    filters: { query: '', dueOnly: false, extraOnly: false, level: 'all' },
  };
}

export function chooseOwnership(session: LabSession, ownership: OwnershipOperation): LabSession {
  return { ...session, visual: { ...session.visual, ownership } };
}

export function toggleSliceCopy(session: LabSession): LabSession {
  const { visual } = session;
  return {
    ...session,
    visual: { ...visual, sliceCopied: !visual.sliceCopied, sliceView: visual.sliceOriginal },
  };
}

export function changeSliceView(session: LabSession): LabSession {
  const { visual } = session;
  const sliceView = visual.sliceView + 1;
  const sliceOriginal = visual.sliceCopied ? visual.sliceOriginal : sliceView;
  return { ...session, visual: { ...visual, sliceView, sliceOriginal } };
}

export function resetSlices(session: LabSession): LabSession {
  return {
    ...session,
    visual: { ...session.visual, sliceCopied: false, sliceOriginal: 20, sliceView: 20 },
  };
}

export function advanceFlow(session: LabSession): LabSession {
  return { ...session, visual: { ...session.visual, flow: (session.visual.flow + 1) % 3 } };
}

export function withLabExplorer(session: LabSession, labExplorer: LabExplorerState): LabSession {
  return { ...session, labExplorer };
}

export function withQuestExplorer(
  session: LabSession,
  exerciseId: string,
  state: QuestState,
): LabSession {
  const questExplorers = new Map(session.questExplorers);
  questExplorers.set(exerciseId, state);
  return { ...session, questExplorers };
}

export type SessionChange = (change: (session: LabSession) => LabSession) => void;
