import type { KitExercise, KitDraftRecord } from '../../features/download-project-kit';
import { createProjectKit, type ProjectKit } from '../routes/project-kit';

interface LabBridge {
  getExercises(): readonly KitExercise[];
  exportState(): { records: Record<string, KitDraftRecord | undefined> };
}

declare global {
  interface Window {
    TallerLab?: LabBridge;
    TallerProjectKit: Readonly<ProjectKit>;
  }
}

// Read on each call: the lab adapter publishes window.TallerLab after this module runs.
const lab = () => window.TallerLab as LabBridge;

window.TallerProjectKit = createProjectKit({
  getExercises: () => lab().getExercises(),
  exportState: () => lab().exportState(),
});
