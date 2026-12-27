export const LEVEL_IDS = ['beginner', 'medium', 'advanced', 'expert'] as const;

export type LevelId = (typeof LEVEL_IDS)[number];

export const LEVEL_LABELS: Record<LevelId, string> = {
  beginner: 'Inicial',
  medium: 'Intermedio',
  advanced: 'Avanzado',
  expert: 'Experto',
};

export const ESSENTIALS_LEVEL = 'essentials' as const;

export const EXERCISE_LEVEL_IDS = [ESSENTIALS_LEVEL, ...LEVEL_IDS] as const;

export type ExerciseLevelId = (typeof EXERCISE_LEVEL_IDS)[number];

export const EXERCISE_LEVEL_LABELS: Record<ExerciseLevelId, string> = {
  essentials: 'Esenciales',
  ...LEVEL_LABELS,
};
