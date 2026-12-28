import type { Exercise } from '../../../../entities/exercise';
import { Miniature, type Point } from '../../../../shared/ui/miniature';
import { PageHero } from '../../../../shared/ui/page-hero';
import { listTowers } from './list-towers';

const ORIGIN: Point = [300, 250];

interface MapHeroProps {
  today: Exercise | undefined;
  started: boolean;
  onOpen: (id: string) => void;
}

const MapHero = ({ today, started, onOpen }: MapHeroProps) => (
  <PageHero
    title="Aprendé tocando"
    lead={
      <span className="lab-map-today">
        {'Un desafío para hoy: '}
        <strong>{today?.title || 'Tu próximo experimento'}</strong>
        {today?.objective ? `. ${today.objective}` : ''}
      </span>
    }
    picture={
      <Miniature scene={listTowers} origin={ORIGIN} unit={66} viewBox="34 -70 830 850" floating />
    }
  >
    <button className="button" onClick={() => today && onOpen(today.id)}>
      {started ? 'Seguir aprendiendo' : 'Entrar al laboratorio'}
    </button>
  </PageHero>
);

export default MapHero;
