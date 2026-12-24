import { useRef, useState, type ChangeEvent } from 'react';
import type { RouteStore } from '../../../entities/guide';
import {
  assertImportSize,
  importFailureNotice,
  type ProgressBackup,
  type ResetConfirmation,
  type ResetOutcome,
} from '../../../features/progress-backup';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import ResetDialog from './ResetDialog';

interface ProgressPanelProps {
  readonly progressBackup: ProgressBackup;
  readonly store: RouteStore;
  notify(message: string): void;
  reloadDocument(): void;
  redraw(): void;
}

const ProgressPanel = ({
  progressBackup,
  store,
  notify,
  reloadDocument,
  redraw,
}: ProgressPanelProps) => {
  const [confirming, setConfirming] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resetButtonRef = useRef<HTMLButtonElement>(null);

  const exportProgress = (): void => {
    downloadJsonFile(progressBackup.exportProgress());
    notify('Copia de progreso exportada.');
  };

  const importChosenFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (file === undefined) return;
    try {
      assertImportSize(file.size);
      const plan = progressBackup.planImport(await file.text());
      const { notice } = await progressBackup.applyImport(plan);
      notify(notice);
    } catch (error) {
      notify(importFailureNotice(error));
    }
    input.value = '';
  };

  const resetEverything = async (confirmation: ResetConfirmation): Promise<ResetOutcome> => {
    const outcome = await progressBackup.resetAll(confirmation);
    if (!('refusal' in outcome)) store.save();
    return outcome;
  };

  const finishReset = (notice: string): void => {
    resetButtonRef.current?.focus();
    notify(notice);
  };

  // The page was left while the request ran: the view on screen is another one and may be stale.
  const announceAfterLeaving = (outcome: ResetOutcome): void => {
    if ('refusal' in outcome) {
      const { passwordMessages, generalMessages } = outcome.refusal;
      const messages = [...passwordMessages, ...generalMessages];
      if (messages.length > 0) notify(messages.join(' '));
      return;
    }
    redraw();
    notify(outcome.notice);
  };

  return (
    <section className="method-panel notes-panel">
      <h2>Tu progreso te pertenece.</h2>
      <p>
        Pasos, favoritos, respuestas y notas se guardan en este navegador. Incluyen también XP,
        sellos e insignias de campaña, más los talleres, notas y etapas de Sistemas. No se
        sincronizan entre dispositivos. Si cambiás de navegador, movés el archivo o borrás sus
        datos, exportá antes una copia.
      </p>
      <div className="data-actions">
        <button className="button secondary" onClick={exportProgress}>
          Exportar progreso
        </button>
        <button className="button secondary" onClick={() => fileInputRef.current?.click()}>
          Importar una copia
        </button>
        <button className="text-button" ref={resetButtonRef} onClick={() => setConfirming(true)}>
          Borrar mi progreso
        </button>
      </div>
      <p className="data-explainer">
        Importar combina los pasos y favoritos. Para notas y respuestas del mismo tema, conserva los
        valores de la copia importada. El temporizador no forma parte del respaldo.
      </p>
      <input
        id="import-file"
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Importar archivo de progreso"
        ref={fileInputRef}
        onChange={(event) => void importChosenFile(event)}
      />
      {confirming ? (
        <ResetDialog
          onConfirm={resetEverything}
          onDone={finishReset}
          onLeftBehind={announceAfterLeaving}
          onClose={() => setConfirming(false)}
          reloadDocument={reloadDocument}
        />
      ) : null}
    </section>
  );
};

export default ProgressPanel;
