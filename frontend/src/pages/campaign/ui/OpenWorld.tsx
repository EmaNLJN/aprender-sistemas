import {
  MISSION_FILTERS,
  matchesMissionFilter,
  missionTypeLabel,
  type DerivedWorld,
  type MissionFilter,
} from '../../../entities/campaign';
import type { MissionContent } from '../model/types';
import MissionCard from './MissionCard';
import WorldCheckpoint from './WorldCheckpoint';
import WorldProgress from './WorldProgress';
import { nextMission } from './world-status';

interface OpenWorldProps {
  world: DerivedWorld;
  nextWorld: DerivedWorld | undefined;
  missions: ReadonlyMap<string, MissionContent>;
  filter: MissionFilter;
  onChooseWorld: (worldId: string) => void;
  onFilter: (filter: MissionFilter, button: HTMLButtonElement) => void;
  onAnswer: (worldId: string, index: number, option: HTMLButtonElement) => void;
}

const OpenWorld = ({
  world,
  nextWorld,
  missions,
  filter,
  onChooseWorld,
  onFilter,
  onAnswer,
}: OpenWorldProps) => {
  const shownMissions = world.missions.filter((mission) =>
    matchesMissionFilter(missionTypeLabel(missions.get(mission.id)!.challengeType), filter),
  );
  const next = nextMission(world);
  return (
    <>
      <div className="quest-columns">
        <div className="quest-brief">
          <h3>Por qué explorarlo</h3>
          <p>{world.why}</p>
          <ol>
            {world.guide?.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <WorldProgress
            key={`progress-${world.id}`}
            world={world}
            nextWorld={nextWorld}
            missions={missions}
            onChooseWorld={onChooseWorld}
          />
        </div>
        <div className="quest-doors">
          <div className="quest-mission-top">
            <h3>Seis misiones para conectar las piezas.</h3>
            <div className="quest-filters" role="group" aria-label="Tipo de misión">
              {MISSION_FILTERS.map((type) => (
                <button
                  key={type}
                  aria-pressed={filter === type}
                  onClick={(event) => onFilter(type, event.currentTarget)}
                >
                  {type === 'all' ? 'Todas' : type}
                </button>
              ))}
            </div>
          </div>
          <div className="quest-missions">
            {shownMissions.map((mission) => (
              <MissionCard
                key={mission.id}
                world={world}
                mission={mission}
                content={missions.get(mission.id)!}
                isNext={mission.id === next?.id}
              />
            ))}
          </div>
        </div>
      </div>
      <WorldCheckpoint key={`checkpoint-${world.id}`} world={world} onAnswer={onAnswer} />
    </>
  );
};

export default OpenWorld;
