import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy } from './inputs.ts';

// keeps[box] is the box that it keeps, or 0. Place 0 is not a box.
const boxesIn = (keeps: readonly number[]) => keeps.length - 1;

const BOXES = 300_000;

export default challenge<[readonly number[], readonly number[]], number>({
  number: 422,
  rust: 'cuantas_se_liberan',
  go: 'cuantasSeLiberan',
  wants: aNumber,
  oracle: (keeps, drops) => {
    const alive = new Set(Array.from({ length: boxesIn(keeps) }, (_, index) => index + 1));
    const held = new Set(alive);
    const unused = () =>
      [...alive].find((box) => !held.has(box) && [...alive].every((other) => keeps[other] !== box));
    for (const dropped of drops) {
      held.delete(dropped);
      for (let box = unused(); box !== undefined; box = unused()) alive.delete(box);
    }
    return boxesIn(keeps) - alive.size;
  },
  quick: (keeps, drops) => {
    // What stays is what a variable or a ring of boxes reaches.
    const dropped = new Set(drops);
    const inUse = new Set<number>();
    const markFrom = (first: number) => {
      for (let box = first; box !== 0 && !inUse.has(box); box = keeps[box]) inUse.add(box);
    };
    const walkOf = keeps.map(() => 0);
    for (let start = 1; start < keeps.length; start += 1) {
      let box = start;
      for (; box !== 0 && walkOf[box] === 0; box = keeps[box]) walkOf[box] = start;
      if (box !== 0 && walkOf[box] === start) markFrom(box);
      if (!dropped.has(start)) markFrom(start);
    }
    return boxesIn(keeps) - inUse.size;
  },
  random: (random) => {
    const boxes = random(0, 7);
    const keeps = [0, ...Array.from({ length: boxes }, () => random(0, boxes))];
    const drops = boxes === 0 ? [] : Array.from({ length: random(0, 12) }, () => random(1, boxes));
    return [keeps, drops];
  },
  say: (keeps, drops) =>
    `En guarda: ${keeps}. ${drops === 'ninguno' ? 'Nadie suelta nada' : `En sueltan: ${drops}`}`,
  cases: [
    ['ejemplo', numbers(0, 2, 0), numbers(2, 1)],
    ['ejemplo', numbers(0, 0, 0, 0), numbers(2)],
    ['ejemplo', numbers(0, 3, 3, 0), numbers(3, 1)],
    ['borde', numbers(0), numbers()],
    ['mejor', numbers(0, 0, 0, 0), numbers()],
    ['borde', numbers(0, 0), numbers(1)],
    ['borde', numbers(0, 0), numbers(1, 1)],
    ['borde', numbers(0, 2, 0), numbers(2)],
    ['borde', numbers(0, 2, 0), numbers(2, 2)],
    ['borde', numbers(0, 2, 0), numbers(1)],
    ['borde', numbers(0, 1), numbers(1)],
    ['borde', numbers(0, 2, 1), numbers(1, 2)],
    ['tipico', numbers(0, 2, 3, 4, 0), numbers(4, 3, 2, 1)],
    ['tipico', numbers(0, 2, 3, 4, 0), numbers(1, 2, 3, 4)],
    ['borde', numbers(0, 2, 3, 4, 0), numbers(4, 3, 2)],
    ['tipico', numbers(0, 2, 3, 4, 0), numbers(1, 3)],
    ['tipico', numbers(0, 3, 3, 0), numbers(3, 1, 2)],
    ['tipico', numbers(0, 3, 3, 0), numbers(1, 2)],
    ['borde', numbers(0, 2, 1, 1), numbers(3, 1, 2)],
    ['tipico', numbers(0, 2, 3, 2), numbers(1, 2, 3)],
    ['tipico', numbers(0, 2, 1, 0), numbers(3, 2, 1)],
    ['tipico', numbers(0, 2, 3, 1), numbers(1, 2, 3)],
    ['tipico', numbers(0, 4, 4, 4, 0), numbers(4, 1, 2, 3)],
    ['tipico', numbers(0, 4, 4, 4, 0), numbers(4, 1, 2)],
    ['borde', numbers(0, 0, 0), numbers(1, 1, 1, 2)],
    ['tipico', numbers(0, 2, 3, 0), numbers(3, 1)],
    ['tipico', numbers(0, 2, 3, 0), numbers(3, 2, 2, 1)],
    ['tipico', numbers(0, 2, 0, 4, 0), numbers(1, 2, 4)],
    ['tipico', numbers(0, 5, 5, 0, 3, 3), numbers(3, 5, 1, 2)],
    [
      'peor',
      numbersBy({
        count: BOXES + 1,
        valueAt: (i) => (i === 0 ? 0 : (i + 1) % (BOXES + 1)),
        rust: 'if i == 0 { 0 } else { (i + 1) % 300001 }',
        go: 'min(i, 1) * ((i + 1) % 300001)',
        say: '300 000 cajas, cada una guarda a la del número siguiente y la última está vacía',
      }),
      numbersBy({
        count: BOXES,
        valueAt: (i) => BOXES - i,
        rust: '300000 - i',
        go: '300000 - i',
        say: 'todas las cajas, de la 300 000 a la 1',
      }),
    ],
    [
      'peor',
      numbersBy({
        count: BOXES + 1,
        valueAt: (i) => Math.max(i - 1, 0),
        rust: 'if i == 0 { 0 } else { i - 1 }',
        go: 'max(i-1, 0)',
        say: '300 000 cajas, cada una guarda a la del número anterior y la 1 está vacía',
      }),
      numbersBy({
        count: BOXES,
        valueAt: (i) => i + 1,
        rust: 'i + 1',
        go: 'i + 1',
        say: 'todas las cajas, de la 1 a la 300 000',
      }),
    ],
    [
      'peor',
      numbersBy({
        count: BOXES + 1,
        valueAt: () => 0,
        rust: 'i * 0',
        go: '0',
        say: '300 000 cajas vacías',
      }),
      numbersBy({
        count: BOXES,
        valueAt: (i) => i + 1,
        rust: 'i + 1',
        go: 'i + 1',
        say: 'todas las cajas, de la 1 a la 300 000',
      }),
    ],
    [
      'peor',
      numbersBy({
        count: BOXES + 1,
        valueAt: (i) => (i === 0 ? 0 : (i % BOXES) + 1),
        rust: 'if i == 0 { 0 } else { i % 300000 + 1 }',
        go: 'min(i, 1) * (i%300000 + 1)',
        say: '300 000 cajas en ronda: cada una guarda a la siguiente y la última, a la 1',
      }),
      numbersBy({
        count: BOXES,
        valueAt: (i) => i + 1,
        rust: 'i + 1',
        go: 'i + 1',
        say: 'todas las cajas, de la 1 a la 300 000',
      }),
    ],
    [
      'peor',
      numbersBy({
        count: BOXES + 1,
        valueAt: (i) => (i < 2 ? 0 : 1),
        rust: 'if i < 2 { 0 } else { 1 }',
        go: 'min(i/2, 1)',
        say: '300 000 cajas: la 1 está vacía y todas las demás guardan a la 1',
      }),
      numbersBy({
        count: BOXES,
        valueAt: (i) => i + 1,
        rust: 'i + 1',
        go: 'i + 1',
        say: 'todas las cajas, de la 1 a la 300 000',
      }),
    ],
  ],
});
