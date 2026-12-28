import type { DerivedWorld } from '../../../entities/campaign';
import { Miniature, type Point } from '../../../shared/ui/miniature';
import { trophyScene } from './trophy-scene';

interface TrophyCaseProps {
  worlds: readonly DerivedWorld[];
}

const ORIGIN: Point = [60, 62];
const EARNED = trophyScene(true);
const PENDING = trophyScene(false);

const TrophyCase = ({ worlds }: TrophyCaseProps) => (
  <section className="quest-trophy-case">
    <div>
      <h2 className="section-title">Ideas que ya pusiste a prueba.</h2>
      <p>
        Tu colección. Las insignias registran práctica y checkpoints superados. Podés volver a
        cualquier mundo sin perder tus logros.
      </p>
    </div>
    <div className="quest-badges">
      {worlds.map((world) => (
        <div
          key={world.id}
          className={`quest-badge ${world.completed ? 'earned' : ''}`}
          aria-label={`${world.badge}: ${world.completed ? 'conseguida' : 'pendiente'}`}
        >
          <span className="quest-niche">
            <Miniature
              scene={world.completed ? EARNED : PENDING}
              origin={ORIGIN}
              unit={30}
              viewBox="0 0 120 130"
            />
          </span>
          <strong>{world.badge}</strong>
          <small>{world.completed ? 'Conseguida' : 'Por descubrir'}</small>
        </div>
      ))}
    </div>
  </section>
);

export default TrophyCase;
