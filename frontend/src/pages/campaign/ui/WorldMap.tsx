import {
  worldSceneFor,
  worldState,
  worldStateName,
  type DerivedWorld,
} from '../../../entities/campaign';
import { LEVEL_LABELS } from '../../../shared/config/levels';
import { Miniature } from '../../../shared/ui/miniature';
import { worldStatus } from './world-status';

interface WorldMapProps {
  worlds: readonly DerivedWorld[];
  selectedId: string;
  onChoose: (worldId: string) => void;
}

const WorldMap = ({ worlds, selectedId, onChoose }: WorldMapProps) => (
  <nav className="quest-map" aria-label="Mundos de la campaña">
    {worlds.map((world, index) => {
      const state = worldState(world);
      const selected = world.id === selectedId;
      const building = worldSceneFor(index);
      return (
        <button
          key={world.id}
          className={`world-node ${state} ${selected ? 'selected' : ''}`}
          aria-pressed={selected}
          aria-label={`Mundo ${index + 1}: ${world.title}, ${worldStateName(state)}`}
          onClick={() => onChoose(world.id)}
        >
          <span className="world-frame">
            <Miniature
              scene={world.unlocked ? building.scene : building.lockedScene}
              origin={building.origin}
              unit={building.unit}
              viewBox="0 0 600 450"
            />
          </span>
          <strong>{world.title}</strong>
          <span className="world-status">{`Mundo ${index + 1} · ${LEVEL_LABELS[world.level]}`}</span>
          <span className="world-status">{worldStatus(world)}</span>
          <progress
            value={world.score}
            max={world.maxScore}
            aria-label={`Experiencia en ${world.title}`}
          />
        </button>
      );
    })}
  </nav>
);

export default WorldMap;
