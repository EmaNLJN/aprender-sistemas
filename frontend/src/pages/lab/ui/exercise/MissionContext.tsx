import { CODE_XP, PREDICTION_XP } from '../../../../entities/campaign/bridge';
import type { MissionContextView } from '../../model/mission-bridges';

interface MissionContextProps {
  context: MissionContextView;
  typeLabel: string;
}

const MissionContext = ({ context, typeLabel }: MissionContextProps) => (
  <div className="quest-lab-context">
    <a href={context.href}>{`← ${context.title}`}</a>
    {context.kind === 'workshop' ? (
      <>
        <span>{context.role === 'core' ? 'Núcleo del taller' : 'Herramienta previa'}</span>
        <span>
          {context.verified ? '✓ Núcleo verificado' : 'Tres pruebas para verificar el núcleo'}
        </span>
      </>
    ) : (
      <>
        <span>{`${context.points}/${CODE_XP + PREDICTION_XP} XP · ${typeLabel}`}</span>
        <span>
          {`${context.code ? '✓' : '○'} Pruebas ${context.prediction ? '✓' : '○'} Predicción`}
        </span>
      </>
    )}
  </div>
);

export default MissionContext;
