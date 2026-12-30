import { challenge } from './challenge.ts';
import { aNumber, text, wordsBy, type Input } from './inputs.ts';

const WORDS = 100_000;

const numbered = (value: number, width: number) => String(value).padStart(width, '0');

// The same words as a rule of wordsBy, from the last to the first.
const backwards = (): Input<string> => {
  const forwards = Array.from({ length: WORDS }, (_, i) => `p${numbered(i, 8)}`);
  return {
    value: forwards.reverse().join(' '),
    rust: '&{ let mut l = (0..100000).map(|i| format!("p{:08}", i)).collect::<Vec<_>>(); l.reverse(); l.join(" ") }',
    go: 'func() string { l := make([]string, 100000); for i := range l { l[i] = fmt.Sprintf("p%08d", i) }; slices.Reverse(l); return strings.Join(l, " ") }()',
    say: '100 000 palabras: una p seguida del número en 8 cifras, desde p00099999 hasta p00000000',
  };
};

const lettersToTell = (word: string, words: readonly string[]) => {
  let length = 1;
  while (
    length < word.length &&
    words.filter((other) => other.startsWith(word.slice(0, length))).length > 1
  )
    length += 1;
  return length;
};

const split = (words: string) => words.split(' ').filter((word) => word !== '');

interface Branch {
  words: number;
  readonly next: Map<string, Branch>;
}

// Tries: how many letters a search box needs to tell every word apart.
export default challenge<[string], number>({
  number: 413,
  rust: 'letras_justas',
  go: 'letrasJustas',
  wants: aNumber,
  oracle: (words) => {
    const all = split(words);
    return all.reduce((total, word) => total + lettersToTell(word, all), 0);
  },
  quick: (words) => {
    // A tree of letters that remembers how many words go through each branch.
    const root: Branch = { words: 0, next: new Map() };
    const all = split(words);
    for (const word of all) {
      let at = root;
      for (const letter of word) {
        const branch = at.next.get(letter) ?? { words: 0, next: new Map<string, Branch>() };
        at.next.set(letter, branch);
        branch.words += 1;
        at = branch;
      }
    }
    return all.reduce((total, word) => {
      let [at, length] = [root, 0];
      while (length < word.length) {
        at = at.next.get(word[length]) as Branch;
        length += 1;
        if (at.words === 1) break;
      }
      return total + length;
    }, 0);
  },
  random: (random) => {
    const letter = () => 'ab1'[random(0, 2)];
    const words = Array.from({ length: random(0, 7) }, () =>
      Array.from({ length: random(1, 5) }, letter).join(''),
    );
    return [[...new Set(words)].join(' ')];
  },
  say: (words) => {
    if (words === 'nada') return 'No hay ninguna palabra';
    return words.startsWith('«') ? `Las palabras son ${words}` : `La lista tiene ${words}`;
  },
  cases: [
    ['ejemplo', text('casa perro')],
    ['ejemplo', text('casa cama')],
    ['ejemplo', text('sol luna sal')],
    ['borde', text('')],
    ['borde', text('a')],
    ['borde', text('extraordinario')],
    ['mejor', text('uno dos tres')],
    ['borde', text('casa casamiento')],
    ['borde', text('casamiento casa')],
    ['borde', text('a ab abc abcd')],
    ['borde', text('abcd abc ab a')],
    ['tipico', text('abc abd abe')],
    ['tipico', text('gato gota gata')],
    ['tipico', text('tren trapo trigo')],
    ['tipico', text('pata rata lata')],
    ['tipico', text('submarino subte sub suma')],
    ['tipico', text('ana banana anana ban')],
    ['borde', text('mar pez maremoto')],
    ['tipico', text('flor flecha frio fuego')],
    ['tipico', text('canto zorro cantar azul canta')],
    ['borde', text('1 10 100 1000')],
    ['tipico', text('r2d2 r2 c3po c4')],
    ['tipico', text('7a 7b 77 a7')],
    ['tipico', text('avion ave abeja arbol')],
    ['borde', text('zzzzzzzza zzzzzzzzb')],
    ['tipico', text('perla pera perro per pez')],
    ['tipico', text('rio ri r roca ropa')],
    ['tipico', text('mesa silla mesada sillon mes')],
    [
      'peor',
      wordsBy({
        count: WORDS,
        valueAt: (i) => numbered(i, 10),
        rust: 'format!("{:010}", i)',
        go: 'fmt.Sprintf("%010d", i)',
        say: '100 000 palabras de 10 cifras: los números del 0 al 99 999, completados con ceros adelante',
      }),
    ],
    ['peor', backwards()],
    [
      'peor',
      wordsBy({
        count: 1000,
        valueAt: (i) => 'a'.repeat(994) + numbered(i, 6),
        rust: '"a".repeat(994) + &format!("{:06}", i)',
        go: 'strings.Repeat("a", 994) + fmt.Sprintf("%06d", i)',
        say: '1 000 palabras de 1 000 letras: 994 veces «a», y después un número del 0 al 999 en 6 cifras',
      }),
    ],
    [
      'peor',
      wordsBy({
        count: 1413,
        valueAt: (i) => 'a'.repeat(i + 1),
        rust: '"a".repeat(i + 1)',
        go: 'strings.Repeat("a", i+1)',
        say: '1 413 palabras: «a», «aa», «aaa»… cada una con una letra más, hasta 1 413',
      }),
    ],
  ],
});
