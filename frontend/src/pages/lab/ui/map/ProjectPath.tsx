import type { ExerciseLanguage } from '../../../../entities/exercise';
import { PROJECT_MISSIONS } from '../../model/practice-content';

const INSPIRATION_SOURCES: readonly (readonly [string, string])[] = [
  [
    'https://contribute.freecodecamp.org/how-to-work-on-coding-challenges/',
    'freeCodeCamp · organización de desafíos',
  ],
  [
    'https://support.leetcode.com/hc/en-us/articles/32442719377939-How-to-create-test-cases-on-LeetCode',
    'LeetCode · casos propios',
  ],
  [
    'https://help.codecademy.com/hc/en-us/articles/23400751016859-AI-Features-available-on-Codecademy',
    'Codecademy · acompañamiento y pistas',
  ],
  [
    'https://www.educative.io/courses/rust-programming-language',
    'Educative · curso interactivo de Rust',
  ],
  [
    'https://learn.replit.com/docs/ai-foundations/lesson-4',
    'Replit · construir y probar en el navegador',
  ],
];

const ProjectPath = ({ language }: { language: ExerciseLanguage }) => (
  <section className="lab-map-section">
    <p className="lab-map-kicker">Del experimento al sistema real</p>
    <h2 className="section-title">El mapa sigue fuera del navegador.</h2>
    <p>
      Los desafíos cubren conceptos del lenguaje con código ejecutable. Herramientas, dependencias,
      red, archivos y rendimiento necesitan además proyectos en tu entorno. Estas misiones completan
      ese recorrido; su evaluación es manual.
    </p>
    <div className="lab-map-missions">
      {PROJECT_MISSIONS[language].map((mission) => (
        <details className="lab-map-mission" key={mission.title}>
          <summary>
            <span className="lab-map-kicker">{mission.level}</span>
            <strong>{mission.title}</strong>
            <small>{mission.topics}</small>
          </summary>
          <p>{mission.why}</p>
          <p>
            <strong>Cómo comprobarlo:</strong>
            {` ${mission.check}`}
          </p>
          <a href={mission.url} target="_blank" rel="noopener noreferrer">
            {mission.label}
          </a>
        </details>
      ))}
    </div>
    <details className="lab-map-notes">
      <summary>Cómo está diseñado este taller y de dónde salen las ideas</summary>
      <p>
        Contenido y ejercicios originales, con fuentes oficiales en cada desafío. Tomamos como
        referencia el ciclo de consigna, código, pruebas y explicación; las soluciones se ejecutan
        con compiladores reales.
      </p>
      <div className="lab-map-links">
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
