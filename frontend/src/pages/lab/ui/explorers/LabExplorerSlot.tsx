import type { Exercise } from '../../../../entities/exercise';
import { labExplorerKindOf } from '../../../../entities/exercise/explorers';
import type { LabSession, SessionChange } from '../../model/lab-session';
import LabExplorer from './LabExplorer';
import { FlowModel, OwnershipModel, SliceModel } from './VisualModels';

interface LabExplorerSlotProps {
  exercise: Exercise;
  session: LabSession;
  onSessionChange: SessionChange;
}

const RUST_MEMORY_VISUALS = ['ownership', 'memory'];
const GO_SLICE_VISUALS = ['memory', 'collections', 'ownership'];

const LabExplorerSlot = ({ exercise, session, onSessionChange }: LabExplorerSlotProps) => {
  const kind = labExplorerKindOf(exercise.id);
  if (kind) {
    return (
      <LabExplorer
        kind={kind}
        language={exercise.language}
        state={session.labExplorer}
        onSessionChange={onSessionChange}
      />
    );
  }
  const visual: string = exercise.visual;
  if (visual === 'none') return null;
  if (exercise.language === 'rust' && RUST_MEMORY_VISUALS.includes(visual)) {
    return <OwnershipModel visual={session.visual} onSessionChange={onSessionChange} />;
  }
  if (exercise.language === 'go' && GO_SLICE_VISUALS.includes(visual)) {
    return <SliceModel visual={session.visual} onSessionChange={onSessionChange} />;
  }
  return (
    <FlowModel exercise={exercise} visual={session.visual} onSessionChange={onSessionChange} />
  );
};

export default LabExplorerSlot;
