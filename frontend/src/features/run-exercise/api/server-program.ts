import { renderHarness, type HarnessTemplates } from '../../../entities/exercise';
import type { RunnableExercise } from '../model/transport';

export const PREVIEW_NONCE = '0'.repeat(32);

export function buildServerProgram(
  templates: HarnessTemplates | null,
  exercise: RunnableExercise,
  draft: string,
  customTest: string,
): string | null {
  if (templates === null) return null;
  return renderHarness(templates[exercise.language], {
    language: exercise.language,
    code: draft,
    nonce: PREVIEW_NONCE,
    tests: exercise.tests,
    customTest,
    imports: exercise.imports,
  });
}
