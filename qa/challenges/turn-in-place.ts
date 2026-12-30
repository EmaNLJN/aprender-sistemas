import { challenge } from './challenge.ts';
import { number, numbers, numbersBy, someNumbers } from './inputs.ts';

const COUNT = 1_000_000;

const inOrder = (count: number) =>
  numbersBy({
    count,
    valueAt: (i) => i + 1,
    rust: 'i + 1',
    go: 'i + 1',
    say: `los números del 1 al ${count === COUNT ? '1 000 000' : '999 999'}, en orden`,
  });

// Lending, moving and sharing: turns a line without giving back a new one.
export default challenge<[readonly number[], number], readonly number[]>({
  number: 419,
  rust: 'correr',
  go: 'correr',
  wants: someNumbers,
  inPlace: true,
  oracle: (line, places) => {
    const turned = [...line];
    // Every whole lap leaves the line as it was.
    const moves = turned.length === 0 ? 0 : places % turned.length;
    for (let move = 0; move < moves; move += 1) turned.unshift(turned.pop() as number);
    return turned;
  },
  quick: (line, places) => {
    // Where each one ends up, without moving anyone before.
    const turned = new Array<number>(line.length);
    line.forEach((one, index) => {
      turned[(index + places) % line.length] = one;
    });
    return turned;
  },
  random: (random) => [Array.from({ length: random(0, 8) }, () => random(-3, 6)), random(0, 25)],
  say: (line, places) =>
    `${line === 'ninguno' ? 'La fila está vacía' : `Fila: ${line}`}. Lugares: ${places}`,
  cases: [
    ['ejemplo', numbers(1, 2, 3, 4, 5), number(2)],
    ['ejemplo', numbers(7, 8, 9), number(1)],
    ['ejemplo', numbers(4, 6), number(3)],
    ['borde', numbers(), number(0)],
    ['borde', numbers(), number(5)],
    ['borde', numbers(9), number(0)],
    ['mejor', numbers(5, 3, 8), number(0)],
    ['borde', numbers(9), number(1_000_000_000)],
    ['borde', numbers(1, 2, 3, 4), number(4)],
    ['borde', numbers(1, 2, 3, 4), number(8)],
    ['borde', numbers(1, 2, 3, 4), number(5)],
    ['borde', numbers(1, 2, 3, 4), number(3)],
    ['borde', numbers(1, 2), number(1)],
    ['borde', numbers(1, 2, 3), number(1_000_000_000)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6), number(2)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6), number(4)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6), number(3)],
    ['tipico', numbers(10, 20, 30, 40, 50), number(1)],
    ['tipico', numbers(10, 20, 30, 40, 50), number(12)],
    ['borde', numbers(7, 7, 7), number(2)],
    ['borde', numbers(5, 5, 1, 5), number(1)],
    ['borde', numbers(-1, 0, -2, 0), number(3)],
    ['borde', numbers(1_000_000_000, -1_000_000_000, 0), number(1)],
    ['tipico', numbers(2, 4, 6, 8, 10, 12, 14), number(10)],
    ['tipico', numbers(3, 1, 4, 1, 5, 9, 2, 6), number(5)],
    ['tipico', numbers(8, 6, 7, 5, 3, 0, 9), number(999_999_999)],
    ['tipico', numbers(11, 12, 13, 14, 15, 16, 17, 18, 19), number(100)],
    ['peor', inOrder(COUNT), number(500_000)],
    ['peor', inOrder(COUNT), number(COUNT - 1)],
    ['peor', inOrder(COUNT), number(999_999_999)],
    ['peor', inOrder(COUNT), number(333_333)],
    ['peor', inOrder(COUNT - 1), number(1_000_000_000)],
  ],
});
