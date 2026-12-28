import { useMemo } from 'react';
import type { GuideStep } from '../../../entities/guide';
import { Miniature, type Point } from '../../../shared/ui/miniature';
import { PageHero } from '../../../shared/ui/page-hero';
import { staircaseScene } from './staircase-scene';

interface RouteHeroProps {
  steps: readonly GuideStep[];
  next: GuideStep | undefined;
  keepAction: (element: HTMLElement | null) => void;
  onOpenLesson: (stepId: string, opener: HTMLElement) => void;
}

const DEFAULT_TITLE = 'Llevá tu idea un paso más allá';
const DEFAULT_OBJECTIVE =
  'Tu almacén clave-valor puede aprender a guardar archivos, medir operaciones y recibir comandos por una conexión de red.';
const ORIGIN: Point = [300, 260];

const RouteHero = ({ steps, next, keepAction, onOpenLesson }: RouteHeroProps) => {
  const position = next ? steps.indexOf(next) : steps.length;
  const scene = useMemo(() => staircaseScene(position), [position]);
  const place = next ? `en el escalón ${position + 1}` : 'en la puerta de la torre';
  return (
    <PageHero
      title="Entendé lo que pasa por dentro"
      lead={
        <>
          <span className="route-step">
            {next
              ? `Vas por el escalón ${position + 1} de ${steps.length}: `
              : `Subiste los ${steps.length} escalones. `}
            <strong>{next?.title ?? DEFAULT_TITLE}</strong>.
          </span>
          <span className="route-objective">{next?.objective ?? DEFAULT_OBJECTIVE}</span>
        </>
      }
      picture={
        <Miniature
          scene={scene}
          origin={ORIGIN}
          unit={38}
          viewBox="-10 -215 700 830"
          label={`Una escalera de doce escalones que sube hasta una torre. La persona está ${place}.`}
        />
      }
    >
      {next ? (
        <button
          ref={keepAction}
          className="button"
          onClick={(event) => onOpenLesson(next.id, event.currentTarget)}
        >
          Empezar esta sesión
        </button>
      ) : (
        <a ref={keepAction} className="button" href="#proyecto">
          Continuar mi proyecto
        </a>
      )}
    </PageHero>
  );
};

export default RouteHero;
