import type { ReactNode } from 'react';
import type { GuideStep } from '../../../entities/guide';

interface FocusCardProps {
  next: GuideStep | undefined;
  label: string;
  keepAction: (element: HTMLElement | null) => void;
  onOpenLesson: (stepId: string, opener: HTMLElement) => void;
  children: ReactNode;
}

const DEFAULT_TITLE = 'Llevá tu idea un paso más allá';
const DEFAULT_OBJECTIVE =
  'Tu almacén clave-valor puede aprender a guardar archivos, medir operaciones y recibir comandos por una conexión de red.';

const FocusCard = ({ next, label, keepAction, onOpenLesson, children }: FocusCardProps) => (
  <section className="focus-card" aria-label="Sesión de hoy">
    <div className="focus-content">
      <span className="small-label">{label}</span>
      <h2>{next?.title || DEFAULT_TITLE}</h2>
      <p>{next?.objective || DEFAULT_OBJECTIVE}</p>
      {next ? (
        <button
          ref={keepAction}
          className="button"
          onClick={(event) => onOpenLesson(next.id, event.currentTarget)}
        >
          Empezar esta sesión <span aria-hidden="true">↗</span>
        </button>
      ) : (
        <a ref={keepAction} className="button" href="#proyecto">
          Continuar mi proyecto <span aria-hidden="true">↗</span>
        </a>
      )}
    </div>
    {children}
  </section>
);

export default FocusCard;
