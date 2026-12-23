import { withLabQuery, type ExercisePhase } from '../../../shared/config/url-grammar';
import type { LabMode } from './lab-session';

export function replaceLabUrl(
  mode: LabMode,
  exerciseId: string | null,
  phase: ExercisePhase,
): void {
  const url = withLabQuery(new URL(location.href), mode, exerciseId ?? '', phase);
  try {
    history.replaceState(null, '', url);
  } catch (error) {
    void error; /* File previews may not expose the History API. */
  }
}
