import { isChallenge, type Exercise, type LabRecord } from '../../../../entities/exercise';
import { questExplorerOf } from '../../../../entities/exercise/explorers';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';
import type { LabSession, SessionChange } from '../../model/lab-session';
import LabExplorerSlot from '../explorers/LabExplorerSlot';
import QuestExplorer from '../explorers/QuestExplorer';
import ChallengeBrief from './ChallengeBrief';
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
      <article className="exercise-concept">
        <h2 className="sr-only">La idea que vas a probar.</h2>
        <p className="exercise-lead">{exercise.intro}</p>
        {isChallenge(exercise) ? (
          <ChallengeBrief exercise={exercise} />
        ) : (
          <>
            <h3>¿Por qué funciona así?</h3>
            <p>{exercise.why}</p>
          </>
        )}
      </article>
      <PredictionCard exercise={exercise} record={record} notify={notify} />
      {!quest && !isChallenge(exercise) && (
        <LabExplorerSlot exercise={exercise} session={session} onSessionChange={onSessionChange} />
      )}
      {quest && (
        <QuestExplorer
          exercise={exercise}
          info={quest}
          state={session.questExplorers.get(exercise.id)}
          onSessionChange={onSessionChange}
        />
      )}
      <ConceptSources sources={exercise.sources} />
      <div className="exercise-footer">
        <p>
          Podés volver a esta explicación mientras programás. Acertar a la primera no es el
          objetivo.
        </p>
        <button className="button" onClick={() => onPhase('code')}>
          Probarlo en código
        </button>
      </div>
    </>
  );
};

export default LearnPhase;
