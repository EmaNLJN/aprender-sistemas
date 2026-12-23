import type { ExerciseLanguage } from '../../../../entities/exercise';
import { PROJECT_MISSIONS } from '../../model/practice-content';

const INSPIRATION_SOURCES: readonly (readonly [string, string])[] = [
  [
    'https://contribute.freecodecamp.org/how-to-work-on-coding-challenges/',
    'freeCodeCamp · organización de desafíos ↗',
  ],
  [
    'https://support.leetcode.com/hc/en-us/articles/32442719377939-How-to-create-test-cases-on-LeetCode',
    'LeetCode · casos propios ↗',
  ],
  [
    'https://help.codecademy.com/hc/en-us/articles/23400751016859-AI-Features-available-on-Codecademy',
    'Codecademy · acompañamiento y pistas ↗',
  ],
  [
    'https://www.educative.io/courses/rust-programming-language',
    'Educative · curso interactivo de Rust ↗',
  ],
  [
    'https://learn.replit.com/docs/ai-foundations/lesson-4',
    'Replit · construir y probar en el navegador ↗',
  ],
];

const ProjectPath = ({ language }: { language: ExerciseLanguage }) => (
  <section className="lab-project-path">
    <div className="eyebrow">DEL EXPERIMENTO AL SISTEMA REAL</div>
    <h2>El mapa sigue fuera del navegador.</h2>
    <p>
      Los desafíos cubren conceptos del lenguaje con código ejecutable. Herramientas, dependencias,
      red, archivos y rendimiento necesitan además proyectos en tu entorno. Estas misiones completan
      ese recorrido; su evaluación es manual.
    </p>
    <div className="mission-grid">
      {PROJECT_MISSIONS[language].map((mission) => (
        <details className="mission-card" key={mission.title}>
          <summary>
            <span className="topic-level">{mission.level}</span>
            <strong>{mission.title}</strong>
            <small>{mission.topics}</small>
          </summary>
          <p>{mission.why}</p>
          <p>
            <strong>Cómo comprobarlo:</strong>
            {` ${mission.check}`}
          </p>
          <a href={mission.url} target="_blank" rel="noopener noreferrer">
            {`${mission.label} ↗`}
          </a>
        </details>
      ))}
    </div>
    <details className="lab-inspiration">
      <summary>Cómo está diseñado este taller y de dónde salen las ideas</summary>
      <p>
        Contenido y ejercicios originales, con fuentes oficiales en cada desafío. Tomamos como
        referencia el ciclo de consigna, código, pruebas y explicación; las soluciones se ejecutan
        con compiladores reales.
      </p>
      <div className="concept-sources">
        {INSPIRATION_SOURCES.map(([href, label]) => (
          <a key={href} href={href} target="_blank" rel="noopener noreferrer">
            {label}
          </a>
        ))}
      </div>
      <p>
        Este revisor usa diagnósticos del compilador, pruebas y explicaciones preparadas. No incluye
        un servicio de IA conversacional ni evalúa automáticamente tus reflexiones.
      </p>
    </details>
  </section>
);

export default ProjectPath;
