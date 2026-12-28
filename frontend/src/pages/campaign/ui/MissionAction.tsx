import type { CampaignMission, DerivedWorld } from '../../../entities/campaign';
import { campaignMissionHref } from '../../../shared/config/url-grammar';

interface MissionActionProps {
  world: DerivedWorld;
  mission: CampaignMission;
  boss: boolean;
  mastered: boolean;
}

function actionLabel(boss: boolean, mastered: boolean): string {
  if (mastered) return 'Volver a experimentar';
  return boss ? 'Enfrentar el desafío final' : 'Abrir misión';
}

const MissionAction = ({ world, mission, boss, mastered }: MissionActionProps) => {
  if (!mission.allowed)
    return (
      <details className="mission-requirements">
        <summary>Ver qué falta para entrar</summary>
        <ul>
          {mission.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </details>
    );
  return (
    <a
      className={`button small ${boss ? '' : 'secondary'}`}
      href={campaignMissionHref(world.id, mission.id)}
    >
      {actionLabel(boss, mastered)}
    </a>
  );
};

export default MissionAction;
