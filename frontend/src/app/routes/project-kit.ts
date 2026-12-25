import {
  buildKitFiles,
  findCoreExercise,
  zipKit,
  type Kit,
  type KitArchive,
  type KitDraftRecord,
  type KitExercise,
  type KitLanguage,
  type KitOptions,
  type KitWorkshop,
} from '../../features/download-project-kit';
import { downloadBlob } from '../../shared/lib/download-file';

export interface KitLab {
  getExercises(): readonly KitExercise[];
  exportState(): { records: Record<string, KitDraftRecord | undefined> };
}

export interface ProjectKit {
  files(workshop: KitWorkshop, language: string, options?: KitOptions): Kit;
  archive(workshop: KitWorkshop, language: string, options?: KitOptions): KitArchive;
  download(workshop: KitWorkshop, language: string): void;
}

export function createProjectKit(lab: KitLab): ProjectKit {
  function files(workshop: KitWorkshop, language: string, options: KitOptions = {}): Kit {
    const exercise = findCoreExercise(workshop, language, lab.getExercises());
    const record = lab.exportState().records[exercise.id] || {};
    return buildKitFiles(workshop, language as KitLanguage, exercise, record, options);
  }
  const archive: ProjectKit['archive'] = (workshop, language, options) =>
    zipKit(files(workshop, language, options));
  return {
    files,
    archive,
    download(workshop, language) {
      const { bytes, name } = archive(workshop, language);
      downloadBlob(new Blob([bytes], { type: 'application/zip' }), name);
    },
  };
}
