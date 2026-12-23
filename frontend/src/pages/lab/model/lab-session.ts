import type { LabExplorerState, QuestState } from '../../../entities/exercise/explorers';
import type { ExercisePhase, LinkQuery } from '../../../shared/config/url-grammar';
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

export const createLabSession: () => LabSession = () => {
  throw new Error('not implemented');
};

export const openLabSession: (
  session: LabSession,
  language: string,
  link: LinkQuery,
  catalog: SessionCatalog,
  savedSelection: string | null | undefined,
) => LabSession = () => {
  throw new Error('not implemented');
};

export const openExerciseSession: (session: LabSession, id: string) => LabSession = () => {
  throw new Error('not implemented');
};

export const showMap: (session: LabSession) => LabSession = () => {
  throw new Error('not implemented');
};

export const choosePhase: (session: LabSession, phase: ExercisePhase) => LabSession = () => {
  throw new Error('not implemented');
};

export const clearSelection: (session: LabSession) => LabSession = () => {
  throw new Error('not implemented');
};

export const searchFor: (session: LabSession, query: string) => LabSession = () => {
  throw new Error('not implemented');
};

export const chooseLevel: (session: LabSession, level: LevelFilter) => LabSession = () => {
  throw new Error('not implemented');
};

export const toggleDueOnly: (session: LabSession) => LabSession = () => {
  throw new Error('not implemented');
};

export const toggleExtraOnly: (session: LabSession) => LabSession = () => {
  throw new Error('not implemented');
};

export const clearFilters: (session: LabSession) => LabSession = () => {
  throw new Error('not implemented');
};

export const chooseOwnership: (
  session: LabSession,
  ownership: OwnershipOperation,
) => LabSession = () => {
  throw new Error('not implemented');
};

export const toggleSliceCopy: (session: LabSession) => LabSession = () => {
  throw new Error('not implemented');
};

export const changeSliceView: (session: LabSession) => LabSession = () => {
  throw new Error('not implemented');
};

export const resetSlices: (session: LabSession) => LabSession = () => {
  throw new Error('not implemented');
};

export const advanceFlow: (session: LabSession) => LabSession = () => {
  throw new Error('not implemented');
};

export const withLabExplorer: (
  session: LabSession,
  labExplorer: LabExplorerState,
) => LabSession = () => {
  throw new Error('not implemented');
};

export const withQuestExplorer: (
  session: LabSession,
  exerciseId: string,
  state: QuestState,
) => LabSession = () => {
  throw new Error('not implemented');
};

export type SessionChange = (change: (session: LabSession) => LabSession) => void;
