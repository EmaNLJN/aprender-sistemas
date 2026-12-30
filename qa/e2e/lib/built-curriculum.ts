import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Language } from './curriculum';

interface BuiltExercise {
  id: string;
  language: Language;
  topicId: string;
  tests: { id: string; label: string; why: string }[];
}

interface BuiltCurriculum {
  essentials: Record<Language, BuiltExercise[]>;
  lab: Record<Language, BuiltExercise[]>;
  quests: Record<Language, BuiltExercise[]>;
  cores: Record<string, BuiltExercise[]>;
}

const built = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../../../build/curriculum.json'), 'utf8'),
) as BuiltCurriculum;

function exercisesOf(language: Language): BuiltExercise[] {
  const cores = Object.values(built.cores).flat();
  return [
    ...built.essentials[language],
    ...built.lab[language],
    ...built.quests[language],
    ...cores.filter((exercise) => exercise.language === language),
  ];
}

export function builtEssential(id: string): BuiltExercise {
  const exercise = [...built.essentials.rust, ...built.essentials.go].find((one) => one.id === id);
  if (exercise === undefined) throw new Error(`The curriculum has no ${id}`);
  return exercise;
}

export function essentialsIds(language: Language): string[] {
  return built.essentials[language].map((exercise) => exercise.id);
}

export function diyIds(language: Language): string[] {
  return built.essentials[language]
    .filter((exercise) => exercise.topicId.includes('-essentials-diy-'))
    .map((exercise) => exercise.id);
}

export function exerciseCount(language: Language): number {
  return exercisesOf(language).length;
}

export function topicCount(language: Language): number {
  return new Set(exercisesOf(language).map((exercise) => exercise.topicId)).size;
}
