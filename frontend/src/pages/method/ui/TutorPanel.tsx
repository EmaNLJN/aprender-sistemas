import { useRef } from 'react';
import type { RouteStore } from '../../../entities/guide';
import { copyWithFallback, type CopyResult } from '../lib/copy-with-fallback';
import { tutorPrompt } from '../model/method-texts';

const COPY_NOTICE: Readonly<Record<CopyResult, string>> = {
  clipboard: 'Pedido copiado. Pegalo en tu asistente.',
  command: 'Pedido copiado.',
  selection: 'Texto seleccionado. Usá Copiar en tu navegador.',
};

interface TutorPanelProps {
  readonly store: RouteStore;
  notify(message: string): void;
}

const TutorPanel = ({ store, notify }: TutorPanelProps) => {
  const promptRef = useRef<HTMLQuoteElement>(null);
  const copy = async (): Promise<void> => {
    const target = promptRef.current;
    if (target === null) return;
    notify(COPY_NOTICE[await copyWithFallback(tutorPrompt(store.getProgress()), target)]);
  };
  return (
    <section className="method-panel notes-panel">
      <h2>Un tutor que te haga pensar.</h2>
      <p>
        Copiá este pedido en tu asistente. Context7 aporta documentación; el asistente acompaña con
        preguntas. El acceso a Context7 depende de las herramientas de ese asistente.
      </p>
      <blockquote className="tutor-prompt" id="tutor-prompt" ref={promptRef}>
        {tutorPrompt(store.getProgress())}
      </blockquote>
      <button className="button secondary" onClick={() => void copy()}>
        Copiar pedido para mi tutor <span aria-hidden="true">↗</span>
      </button>
    </section>
  );
};

export default TutorPanel;
