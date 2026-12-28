import type { ProgressBackup } from '../../../features/progress-backup';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import { backupSizeLabel } from '../model/method-texts';

interface BackupsPanelProps {
  readonly progressBackup: ProgressBackup;
  notify(message: string): void;
}

const BackupsPanel = ({ progressBackup, notify }: BackupsPanelProps) => {
  const backups = progressBackup.listBackups();
  if (backups.length === 0) return null;
  const download = (key: string): void => {
    const file = progressBackup.readBackup(key);
    if (file === undefined) return;
    downloadJsonFile(file);
    notify('Respaldo descargado.');
  };
  return (
    <section className="method-section">
      <h2 className="section-title">Respaldos de seguridad</h2>
      <p>
        Cuando esta versión no pudo leer parte de tu progreso, guardó acá el texto original.
        Descargalo antes de borrar los datos del navegador; «Borrar mi progreso» también los
        elimina.
      </p>
      <ul className="method-list">
        {backups.map(({ area, key, text }) => (
          <li key={key}>
            <strong>{area}</strong>
            {` · ${key} · ${backupSizeLabel(text)} `}
            <button
              className="button secondary"
              aria-label={`Descargar respaldo de ${area}: ${key}`}
              onClick={() => download(key)}
            >
              Descargar
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default BackupsPanel;
