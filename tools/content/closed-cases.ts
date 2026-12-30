import { child, fail, type Place } from './content-error.ts';
import type { JsonRecord } from './shape.ts';

// The exercises that build something from scratch end in challenges, whose cases are closed: the
// source says what each one looks for, and the student only sees its number.
const CHALLENGE_TOPIC_MARK = '-essentials-diy-challenges-';
const FEWEST = 10;
const MOST = 100;
const EXAMPLES = 3;
const EXAMPLE = 'ejemplo';
const EDGES = ['mejor', 'peor', 'borde'];

export const CASE_KINDS = [EXAMPLE, 'tipico', ...EDGES];

export const isChallengeTopic = (topicId: string) => topicId.includes(CHALLENGE_TOPIC_MARK);

function checkOpenCases(tests: readonly JsonRecord[], place: Place): void {
  const index = tests.findIndex((test) => Object.hasOwn(test, 'covers'));
  if (index !== -1)
    fail(child(child(place, index), 'covers'), 'sólo va en los casos de un desafío');
}

export function checkCases(topicId: string, tests: readonly JsonRecord[], place: Place): void {
  if (!isChallengeTopic(topicId)) return checkOpenCases(tests, place);
  if (tests.length < FEWEST || tests.length > MOST)
    fail(place, `un desafío lleva entre ${FEWEST} y ${MOST} casos, y hay ${tests.length}`);
  tests.forEach((test, index) => {
    const at = child(place, index);
    if (!Object.hasOwn(test, 'covers')) fail(at, 'falta la clave «covers»');
    if ((test.covers === EXAMPLE) !== index < EXAMPLES)
      fail(child(at, 'covers'), 'los tres primeros casos, y sólo ellos, son los ejemplos');
    const label = `Caso ${index + 1}`;
    if (test.label !== label)
      fail(
        child(at, 'label'),
        `en un desafío va «${label}»: el alumno no sabe qué busca cada caso`,
      );
  });
  for (const kind of EDGES)
    if (!tests.some((test) => test.covers === kind))
      fail(place, `falta un caso que cubra «${kind}»`);
}

export function publishedCases(tests: readonly JsonRecord[]): JsonRecord[] {
  return tests.map((test) =>
    Object.fromEntries(Object.entries(test).filter(([key]) => key !== 'covers')),
  );
}
