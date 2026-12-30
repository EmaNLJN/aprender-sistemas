import type { Input, Output } from './inputs.ts';

export type Kind = 'ejemplo' | 'tipico' | 'mejor' | 'borde' | 'peor';
export type Random = (from: number, to: number) => number;

type Inputs<Args extends readonly unknown[]> = {
  readonly [Index in keyof Args]: Input<Args[Index]>;
};

interface Challenge<Args extends readonly unknown[], Want> {
  // The exercise in both languages: 403 is rust-403 and go-403.
  readonly number: number;
  readonly rust: string;
  readonly go: string;
  readonly wants: Output<Want>;
  // The function gives nothing back: it changes its first list, and that list is the answer.
  readonly inPlace?: boolean;
  // It follows the statement word by word. Slow is fine: it shares no idea with the solution.
  readonly oracle: (...args: Args) => Want;
  // For the sizes that the oracle does not reach. Both have to agree on thousands of random inputs.
  readonly quick?: (...args: Args) => Want;
  readonly random: (random: Random) => Args;
  readonly say: (...said: string[]) => string;
  readonly cases: readonly (readonly [Kind, ...Inputs<Args>])[];
}

export interface ClosedCase {
  readonly id: string;
  readonly label: string;
  readonly expression: string;
  readonly why: string;
  readonly failure: string;
  readonly covers: Kind;
}

export interface PreparedChallenge {
  readonly number: number;
  readonly casesIn: (language: 'rust' | 'go') => readonly ClosedCase[];
  // The first random input where the two ways of answering differ.
  readonly disagreement: (random: Random, rounds: number) => string | null;
}

const FAILURE =
  'Empezá por el primero que no pasa: seguilo a mano con tu código, paso por paso, y buscá dónde se separa de lo que se espera.';

const sameAnswer = (one: unknown, other: unknown) =>
  one === other || JSON.stringify(one) === JSON.stringify(other);

function callOf(
  language: 'rust' | 'go',
  name: string,
  inputs: readonly Input<unknown>[],
  inPlace: boolean,
): string {
  const [first, ...others] = inputs.map((input) => input[language]);
  if (!inPlace) return `${name}(${[first, ...others].join(', ')})`;
  return language === 'rust'
    ? `({ let mut l = (${first}).to_vec(); ${name}(${['&mut l', ...others].join(', ')}); l })`
    : `func() []int { l := ${first}; ${name}(${['l', ...others].join(', ')}); return l }()`;
}

export function challenge<Args extends readonly unknown[], Want>(
  definition: Challenge<Args, Want>,
): PreparedChallenge {
  const { oracle, quick = oracle, wants, say, inPlace = false } = definition;
  const answers = definition.cases.map(([kind, ...inputs]) => {
    const args = inputs.map((input) => (input as Input<unknown>).value) as unknown as Args;
    return kind === 'peor' ? quick(...args) : oracle(...args);
  });
  return {
    number: definition.number,
    casesIn: (language) =>
      definition.cases.map(([covers, ...rest], index) => {
        const inputs = rest as readonly Input<unknown>[];
        const call = callOf(language, definition[language], inputs, inPlace);
        return {
          id: `t${index + 1}`,
          label: `Caso ${index + 1}`,
          expression: wants[language](call, answers[index]),
          why: `${say(...inputs.map((input) => input.say))}. Se espera ${wants.say(answers[index])}.`,
          failure: FAILURE,
          covers,
        };
      }),
    disagreement: (random, rounds) => {
      for (let round = 0; round < rounds; round += 1) {
        const args = definition.random(random);
        if (!sameAnswer(oracle(...args), quick(...args))) return JSON.stringify(args);
      }
      return null;
    },
  };
}
