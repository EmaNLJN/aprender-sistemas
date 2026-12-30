import type { Exercise } from '../../../../entities/exercise';

const EXAMPLES = 3;

const ChallengeBrief = ({ exercise }: { exercise: Exercise }) => {
  const [statement, ...rules] = exercise.why.split('\n');
  return (
    <section className="exercise-task exercise-challenge">
      <p>{statement}</p>
      <h2>Reglas</h2>
      <ul>
        {rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <h2>Ejemplos</h2>
      <ul>
        {exercise.tests.slice(0, EXAMPLES).map((example) => (
          <li key={example.id}>{example.why}</li>
        ))}
      </ul>
      <h2>Restricciones</h2>
      <ul>
        {exercise.instructions.map((constraint) => (
          <li key={constraint}>{constraint}</li>
        ))}
      </ul>
    </section>
  );
};

export default ChallengeBrief;
