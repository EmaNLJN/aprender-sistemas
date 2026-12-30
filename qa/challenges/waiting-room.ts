import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy } from './inputs.ts';

const COUNT = 300_000;
const ARRIVALS = 200_000;

// The first `arrivals` minutes bring a person each, and the rest attend one each.
const crowd = (urgencyAt: (index: number) => number, rust: string, go: string, say: string) =>
  numbersBy({
    count: COUNT,
    valueAt: (i) => (i < ARRIVALS ? urgencyAt(i) : 0),
    rust: `if i < ${ARRIVALS} { ${rust} } else { 0 }`,
    go: `func() int { if i < ${ARRIVALS} { return ${go} }; return 0 }()`,
    say: `300 000 minutos: primero llegan 200 000 personas, ${say}, y después 100 000 ceros`,
  });

// A review of trees: the longest wait at the emergency room.
export default challenge<[readonly number[]], number>({
  number: 416,
  rust: 'la_espera_mas_larga',
  go: 'laEsperaMasLarga',
  wants: aNumber,
  oracle: (minutes) => {
    const waiting: { urgency: number; since: number }[] = [];
    let longest = 0;
    minutes.forEach((urgency, now) => {
      if (urgency > 0) return waiting.push({ urgency, since: now });
      if (waiting.length === 0) return;
      // The list is in arrival order: the first of the most urgent ones is the oldest.
      const highest = Math.max(...waiting.map((one) => one.urgency));
      const at = waiting.findIndex((one) => one.urgency === highest);
      const [attended] = waiting.splice(at, 1);
      longest = Math.max(longest, now - attended.since);
    });
    return longest;
  },
  quick: (minutes) => {
    // Every arrival gets its place in the order of attention beforehand. A Fenwick tree
    // counts who is waiting in each stretch of places, to find the first one present.
    const arrivals = minutes.flatMap((urgency, since) => (urgency > 0 ? [{ urgency, since }] : []));
    const order = arrivals.toSorted((a, b) => b.urgency - a.urgency || a.since - b.since);
    const placeOf = new Map(order.map((one, index) => [one.since, index + 1]));
    const counts = new Array<number>(order.length + 1).fill(0);
    const add = (place: number, change: number) => {
      for (let at = place; at <= order.length; at += at & -at) counts[at] += change;
    };
    const firstPresent = () => {
      let at = 0;
      for (let step = 2 ** 20; step > 0; step = Math.floor(step / 2))
        if (at + step <= order.length && counts[at + step] === 0) at += step;
      return at + 1;
    };
    let [present, longest] = [0, 0];
    minutes.forEach((urgency, now) => {
      if (urgency > 0) {
        add(placeOf.get(now) ?? 0, 1);
        present += 1;
      } else if (present > 0) {
        const place = firstPresent();
        add(place, -1);
        present -= 1;
        longest = Math.max(longest, now - order[place - 1].since);
      }
    });
    return longest;
  },
  random: (random) => [
    Array.from({ length: random(0, 14) }, () => (random(0, 1) === 0 ? 0 : random(1, 3))),
  ],
  say: (minutes) =>
    minutes === 'ninguno' ? 'No pasa ningún minuto' : `Minuto por minuto: ${minutes}`,
  cases: [
    ['ejemplo', numbers(3, 8, 0, 0)],
    ['ejemplo', numbers(5, 0, 2, 0)],
    ['ejemplo', numbers(1, 2, 3, 0)],
    ['borde', numbers()],
    ['borde', numbers(0)],
    ['borde', numbers(7)],
    ['mejor', numbers(4, 0)],
    ['borde', numbers(0, 0, 0)],
    ['borde', numbers(4, 6, 9)],
    ['borde', numbers(0, 5, 0)],
    ['borde', numbers(0, 0, 5, 3, 0, 0)],
    ['borde', numbers(5, 5, 0, 0)],
    ['borde', numbers(5, 5, 5, 0, 0, 0)],
    ['borde', numbers(2, 2, 0)],
    ['borde', numbers(1, 9, 0)],
    ['borde', numbers(9, 1, 0)],
    ['borde', numbers(1, 0, 0, 0, 1, 0)],
    ['tipico', numbers(2, 9, 0, 9, 0, 9, 0, 0)],
    ['tipico', numbers(1, 2, 3, 4, 5, 0, 0, 0, 0, 0)],
    ['tipico', numbers(5, 4, 3, 2, 1, 0, 0, 0, 0, 0)],
    ['tipico', numbers(3, 3, 7, 0, 3, 7, 0, 0, 0, 0)],
    ['borde', numbers(1, 5, 0, 5, 0, 5, 0)],
    ['tipico', numbers(4, 4, 8, 4, 0, 0, 4, 0, 0, 0)],
    ['tipico', numbers(6, 2, 6, 0, 2, 0, 0, 9, 0, 0)],
    ['tipico', numbers(0, 8, 1, 0, 0, 0, 1, 8, 0, 0)],
    ['tipico', numbers(2, 1, 3, 0, 1, 3, 0, 2, 0, 0, 0, 0)],
    ['tipico', numbers(10, 20, 30, 0, 40, 5, 0, 0, 25, 0, 0, 0)],
    ['borde', numbers(1_000_000_000, 999_999_999, 1_000_000_000, 0, 0, 0)],
    ['tipico', numbers(7, 7, 0, 8, 7, 0, 7, 0, 0, 0, 0)],
    ['tipico', numbers(6, 9, 1, 8, 4, 1, 0, 0, 0)],
    ['peor', crowd(() => 5, '5', '5', 'todas con urgencia 5')],
    ['peor', crowd((i) => i + 1, 'i + 1', 'i + 1', 'con urgencias 1, 2, 3… hasta 200 000')],
    [
      'peor',
      crowd(
        (i) => ARRIVALS - i,
        `${ARRIVALS} - i`,
        `${ARRIVALS} - i`,
        'con urgencias desde 200 000 bajando hasta 1',
      ),
    ],
    [
      'peor',
      crowd(
        (i) => ((i * 7919) % 1009) + 1,
        '(i * 7919) % 1009 + 1',
        '(i*7919)%1009 + 1',
        'con urgencias mezcladas de 1 a 1009',
      ),
    ],
    [
      'peor',
      numbersBy({
        count: COUNT,
        valueAt: (i) => (i >= 150_000 && i % 2 === 0 ? 0 : (i % 1000) + 1),
        rust: 'if i >= 150000 && i % 2 == 0 { 0 } else { i % 1000 + 1 }',
        go: 'func() int { if i >= 150000 && i%2 == 0 { return 0 }; return i%1000 + 1 }()',
        say: '300 000 minutos: primero llegan 150 000 personas, con urgencias que van de 1 a 1000 y vuelven a empezar, y después, hasta el final, se alternan una atención y una llegada',
      }),
    ],
  ],
});
