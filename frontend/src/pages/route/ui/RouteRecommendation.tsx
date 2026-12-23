import type { GuideLanguage } from '../../../entities/guide';

const RECOMMENDATION: Record<GuideLanguage, string> = {
  rust: 'Usá 100 Exercises como hilo conductor y el libro de Brown para destrabar conceptos. Rustlings es otra forma de practicar; no hace falta terminar todos los cursos.',
  go: 'Empezá con el Tour y seguí con Learn Go with Tests. Usá Exercism para practicar un concepto o Gophercises para cambiar de desafío.',
};

interface RouteRecommendationProps {
  language: GuideLanguage;
}

const RouteRecommendation = ({ language }: RouteRecommendationProps) => (
  <div className="recommendation-strip">
    <span className="strip-icon" aria-hidden="true">
      i
    </span>
    <p>
      <strong>Un recurso principal. Un proyecto propio.</strong>
      <br />
      {`${RECOMMENDATION[language]} `}
      <a href="#biblioteca">Explorá la biblioteca</a>.
    </p>
  </div>
);

export default RouteRecommendation;
