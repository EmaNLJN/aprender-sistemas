import type { Exercise, LabRecord } from '../../../../entities/exercise';
import { questExplorerOf } from '../../../../entities/exercise/explorers';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';
import type { LabSession, SessionChange } from '../../model/lab-session';
import LabExplorerSlot from '../explorers/LabExplorerSlot';
import QuestExplorer from '../explorers/QuestExplorer';
import ConceptSources from './ConceptSources';
import PredictionCard from './PredictionCard';

interface LearnPhaseProps {
  exercise: Exercise;
  record: LabRecord;
  session: LabSession;
  notify: (message: string) => void;
  onSessionChange: SessionChange;
  onPhase: (phase: ExercisePhase) => void;
}

const LearnPhase = ({
  exercise,
  record,
  session,
  notify,
  onSessionChange,
  onPhase,
}: LearnPhaseProps) => {
  const quest = questExplorerOf(exercise.id);
  return (
    <>
      <div className="lab-concept-layout">
        <article className="concept-article">
          <h2>La idea que vas a probar.</h2>
          <p>{exercise.intro}</p>
          <div className="concept-why">
            <h3>¿Por qué funciona así?</h3>
            <p>{exercise.why}</p>
          </div>
          <ConceptSources sources={exercise.sources} />
          {!quest && (
            <LabExplorerSlot
              exercise={exercise}
              session={session}
              onSessionChange={onSessionChange}
            />
          )}
        </article>
        <PredictionCard exercise={exercise} record={record} notify={notify} />
      </div>
      {quest && (
        <QuestExplorer
          exercise={exercise}
          info={quest}
          state={session.questExplorers.get(exercise.id)}
          onSessionChange={onSessionChange}
        />
      )}
      <div className="lab-phase-footer">
        <p>
          Podés volver a esta explicación mientras programás. Acertar a la primera no es el
          objetivo.
        </p>
        <button className="button" onClick={() => onPhase('code')}>
          Probarlo en código →
        </button>
      </div>
    </>
  );
};

export default LearnPhase;
