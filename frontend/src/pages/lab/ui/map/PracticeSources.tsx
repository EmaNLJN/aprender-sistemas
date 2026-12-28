import type { ExerciseLanguage } from '../../../../entities/exercise';
import { PRACTICE_SOURCES } from '../../model/practice-content';

const COMMUNITY_LINK = { target: '_blank', rel: 'noopener noreferrer' } as const;

const CommunityExperience = ({ language }: { language: ExerciseLanguage }) =>
  language === 'rust' ? (
    <>
      {'En '}
      <a
        href="https://www.reddit.com/r/learnrust/comments/1tknvle/where_should_i_learn_rust/"
        {...COMMUNITY_LINK}
      >
        esta conversación de r/learnrust (mayo de 2026)
      </a>
      , algunas personas recomiendan acompañar las lecturas con Rustlings y proyectos pequeños.
    </>
  ) : (
    <>
      {'La '}
      <a href="https://go.dev/wiki/Learn" {...COMMUNITY_LINK}>
        Go Wiki
      </a>
      {' incluye estos recursos de la comunidad. En el '}
      <a href="https://forum.exercism.org/t/tdd-and-the-golang-track/11535" {...COMMUNITY_LINK}>
        foro de Exercism
      </a>
      {' se discute la diferencia entre resolver pruebas dadas y aprender a escribir las propias.'}
    </>
  );

const PracticeSources = ({ language }: { language: ExerciseLanguage }) => (
  <section className="lab-map-section">
    <p className="lab-map-kicker">Más práctica, con un propósito</p>
    <h2 className="section-title">Del ejercicio a tu propia idea.</h2>
    <p>
      Alterná un desafío corto con una variante tuya. Cuando puedas explicar por qué funciona, llevá
      esa misma idea a un proyecto pequeño.
    </p>
    <div className="lab-map-sources">
      {PRACTICE_SOURCES[language].map((source) => (
        <article key={source.url}>
          <span className="lab-map-kicker">{source.purpose}</span>
          <h3>
            <a href={source.url} target="_blank" rel="noopener noreferrer">
              {source.title}
            </a>
          </h3>
          <p>{source.description}</p>
        </article>
      ))}
    </div>
    <details className="lab-map-notes">
      <summary>Qué tomamos de estos recorridos y de la comunidad</summary>
      <p>
        Los desafíos de este taller son originales. Combinan conceptos, reparaciones, problemas
        clásicos y mini sistemas: inspirados en los formatos de práctica de estos recursos, con
        documentación oficial en cada ejercicio.
      </p>
      <p>
        <CommunityExperience language={language} />
        {
          ' Son referencias y experiencias, no un ranking ni una garantía de resultados. Por eso podés crear tus propios casos y elegir qué dificultad practicar.'
        }
      </p>
    </details>
  </section>
);

export default PracticeSources;
