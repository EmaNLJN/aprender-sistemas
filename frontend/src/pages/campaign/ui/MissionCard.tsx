import {
  CODE_XP,
  PREDICTION_XP,
  missionTypeLabel,
  type CampaignMission,
  type DerivedWorld,
} from '../../../entities/campaign';
import type { MissionContent } from '../model/types';
import Door from './Door';
import MissionAction from './MissionAction';
import MissionSeal from './MissionSeal';

interface MissionCardProps {
  world: DerivedWorld;
  mission: CampaignMission;
  content: MissionContent;
  isNext: boolean;
}

const MissionCard = ({ world, mission, content, isNext }: MissionCardProps) => {
  const boss = mission.id === world.bossId;
  const mastered = mission.code && mission.prediction;
  const classes = [
    'quest-mission',
    boss && 'is-boss',
    mastered && 'is-mastered',
    !mission.allowed && 'is-locked',
    isNext && 'is-next',
  ].filter(Boolean);
  return (
    <article className={classes.join(' ')}>
      <Door open={mission.code} />
      <div className="quest-mission-text">
        <h4>{content.title}</h4>
        <div className="quest-mission-title">
          <span className="mission-type">{missionTypeLabel(content.challengeType)}</span>
          <span className="mission-points">{`${mission.points}/${CODE_XP + PREDICTION_XP} XP`}</span>
          {mission.code ? <span className="mission-state">Abierta</span> : null}
          {isNext ? <span className="mission-state">Sigue</span> : null}
        </div>
        <p>{content.objective}</p>
        <div className="mission-seals">
          <MissionSeal earned={mission.code} label="Pruebas" points={CODE_XP} />
          <MissionSeal earned={mission.prediction} label="Predicción" points={PREDICTION_XP} />
        </div>
        {mission.assisted ? (
          <small className="mission-assisted">Práctica con solución de apoyo</small>
        ) : null}
        <MissionAction world={world} mission={mission} boss={boss} mastered={mastered} />
      </div>
    </article>
  );
};

export default MissionCard;
