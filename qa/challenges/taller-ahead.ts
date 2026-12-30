import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy } from './inputs.ts';

const COUNT = 200_000;

const row = (valueAt: (index: number) => number, rust: string, go: string, say: string) =>
  numbersBy({ count: COUNT, valueAt, rust, go, say: `200 000 personas: ${say}` });

// A tree with pointers: how many pairs have the taller one in front.
export default challenge<[readonly number[]], number>({
  number: 421,
  rust: 'cuantos_tapan',
  go: 'cuantosTapan',
  wants: aNumber,
  oracle: (heights) =>
    heights.reduce(
      (total, height, place) =>
        total + heights.slice(0, place).filter((other) => other > height).length,
      0,
    ),
  quick: (heights) => {
    // A Fenwick tree over the different heights counts how many of those seen are not taller.
    const sorted = [...new Set(heights)].sort((one, other) => one - other);
    const rankOf = new Map(sorted.map((height, index) => [height, index + 1]));
    const seen = new Array<number>(sorted.length + 1).fill(0);
    return heights.reduce((total, height, place) => {
      const rank = rankOf.get(height) ?? 0;
      let notTaller = 0;
      for (let at = rank; at > 0; at -= at & -at) notTaller += seen[at];
      for (let at = rank; at <= sorted.length; at += at & -at) seen[at] += 1;
      return total + place - notTaller;
    }, 0);
  },
  random: (random) => [Array.from({ length: random(0, 10) }, () => random(1, 5))],
  say: (heights) =>
    heights === 'ninguno'
      ? 'No hay nadie en la fila'
      : `Alturas, de adelante hacia atrás: ${heights}`,
  cases: [
    ['ejemplo', numbers(180, 170, 175)],
    ['ejemplo', numbers(160, 170, 180)],
    ['ejemplo', numbers(190, 185, 180)],
    ['borde', numbers()],
    ['mejor', numbers(170)],
    ['borde', numbers(170, 170)],
    ['borde', numbers(170, 170, 170, 170)],
    ['borde', numbers(1, 2)],
    ['borde', numbers(2, 1)],
    ['borde', numbers(2, 1, 1)],
    ['borde', numbers(2, 2, 1)],
    ['borde', numbers(1, 2, 1)],
    ['tipico', numbers(3, 1, 2)],
    ['tipico', numbers(2, 3, 1)],
    ['tipico', numbers(5, 4, 3, 2, 1)],
    ['tipico', numbers(1, 3, 2, 4, 6, 5)],
    ['borde', numbers(1_000_000_000, 1)],
    ['borde', numbers(1, 1_000_000_000, 999_999_999)],
    ['tipico', numbers(4, 1, 3, 1, 4, 2)],
    ['tipico', numbers(175, 160, 175, 190, 160, 181)],
    ['tipico', numbers(10, 10, 9, 9, 8, 8)],
    ['borde', numbers(9, 1, 2, 3, 4, 5)],
    ['borde', numbers(2, 3, 4, 5, 1)],
    ['tipico', numbers(50, 20, 60, 10, 40, 30)],
    ['tipico', numbers(7, 3, 9, 1, 8, 2, 6, 4, 5)],
    ['tipico', numbers(100, 300, 200, 300, 100, 200, 100)],
    ['tipico', numbers(6, 7, 8, 1, 2, 3)],
    ['peor', row((i) => i + 1, 'i + 1', 'i + 1', 'miden 1, 2, 3… hasta 200 000, en ese orden')],
    [
      'peor',
      row(
        (i) => COUNT - i,
        '200000 - i',
        '200000 - i',
        'miden desde 200 000 bajando de a uno hasta 1',
      ),
    ],
    [
      'peor',
      row(
        (i) => 1_000_000_000 - i * 5000,
        '1000000000 - i * 5000',
        '1000000000 - i*5000',
        'la primera mide 1 000 000 000 y cada una, 5000 menos que la de adelante',
      ),
    ],
    [
      'peor',
      row(
        (i) => i * 5000 + 1,
        'i * 5000 + 1',
        'i*5000 + 1',
        'la primera mide 1 y cada una, 5000 más que la de adelante',
      ),
    ],
    [
      'peor',
      row(
        (i) => ((i * 7919) % 1009) * 900_000 + 1,
        '(i * 7919) % 1009 * 900000 + 1',
        '(i*7919)%1009*900000 + 1',
        'con 1009 alturas distintas, de 1 a 907 200 001, mezcladas',
      ),
    ],
    [
      'peor',
      row(
        (i) => (i < COUNT / 2 ? 2 : 1),
        'if i < 100000 { 2 } else { 1 }',
        'func() int { if i < 100000 { return 2 }; return 1 }()',
        'las primeras 100 000 miden 2, y las otras 100 000 miden 1',
      ),
    ],
  ],
});
