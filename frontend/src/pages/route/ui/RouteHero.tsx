import { Fragment } from 'react';
import type { GuideLanguage } from '../../../entities/guide';
import { languageName } from '../model/route-view';

interface CodeSegment {
  id: string;
  kind?: 'token' | 'comment';
  text: string;
}

interface CodeArt {
  fileName: string;
  segments: CodeSegment[];
}

const CODE_ART: Record<GuideLanguage, CodeArt> = {
  rust: {
    fileName: 'main.rs',
    segments: [
      { id: 's0', kind: 'token', text: 'fn' },
      { id: 's1', text: ' main() {\n  ' },
      { id: 's2', kind: 'token', text: 'let' },
      { id: 's3', text: ' curiosidad = ' },
      { id: 's4', kind: 'token', text: 'true' },
      { id: 's5', text: ';\n  ' },
      { id: 's6', kind: 'comment', text: '// Un problema a la vez.' },
      { id: 's7', text: '\n  aprender(curiosidad);\n}' },
    ],
  },
  go: {
    fileName: 'main.go',
    segments: [
      { id: 's8', kind: 'token', text: 'func' },
      { id: 's9', text: ' main() {\n  curiosidad := ' },
      { id: 's10', kind: 'token', text: 'true' },
      { id: 's11', text: '\n  ' },
      { id: 's12', kind: 'comment', text: '// Un problema a la vez.' },
      { id: 's13', text: '\n  aprender(curiosidad)\n}' },
    ],
  },
};

const TRACK_PILL: Record<GuideLanguage, string> = {
  rust: 'Rust · recomendado para vos',
  go: 'Go · construir y experimentar',
};

interface RouteHeroProps {
  language: GuideLanguage;
  moduleCount: number;
  stepCount: number;
}

const RouteHero = ({ language, moduleCount, stepCount }: RouteHeroProps) => {
  const art = CODE_ART[language];
  return (
    <section className="hero" aria-label="Bienvenida">
      <div>
        <div className="eyebrow">
          <span className="eyebrow-line" />
          {` TU TALLER DE ${languageName(language).toUpperCase()}`}
        </div>
        <h1>
          Entendé lo que
          <br />
          pasa <em>por dentro.</em>
        </h1>
        <p className="hero-description">
          Ya sabés programar. Ahora construí una comprensión más profunda, con desafíos pequeños y
          cosas que funcionan.
        </p>
        <div className="hero-meta">
          <span className="pill accent">{TRACK_PILL[language]}</span>
          <span>{`${moduleCount} etapas`}</span>
          <span aria-hidden="true">·</span>
          <span>{`${stepCount} sesiones a tu ritmo`}</span>
        </div>
      </div>
      <div className="code-art" aria-label="Ilustración de código, no es un ejercicio ejecutable">
        <div className="code-window">
          <div className="window-top">
            <div className="window-dots">
              <i />
              <i />
              <i />
            </div>
            <span>{art.fileName}</span>
          </div>
          <pre>
            {art.segments.map((segment) =>
              segment.kind ? (
                <span key={segment.id} className={segment.kind}>
                  {segment.text}
                </span>
              ) : (
                <Fragment key={segment.id}>{segment.text}</Fragment>
              ),
            )}
          </pre>
        </div>
        <p className="art-caption">MENOS MIRAR. MÁS PROBAR. ↗</p>
      </div>
    </section>
  );
};

export default RouteHero;
