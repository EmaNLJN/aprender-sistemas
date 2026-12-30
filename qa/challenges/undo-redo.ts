import { challenge } from './challenge.ts';
import { aText, text, textOf } from './inputs.ts';

const letters = ['a', 'b', '<', '>', '-'];

// Stacks: what an editor shows after writing, erasing, undoing and redoing.
export default challenge<[string], string>({
  number: 404,
  rust: 'texto_final',
  go: 'textoFinal',
  wants: aText,
  oracle: (keys) => {
    // Keeps every version of the text: undoing moves back one version.
    let versions = [''];
    let at = 0;
    for (const key of keys) {
      if (key === '<') at = Math.max(0, at - 1);
      else if (key === '>') at = Math.min(versions.length - 1, at + 1);
      else if (key !== '-' || versions[at] !== '') {
        const now = versions[at];
        versions = [...versions.slice(0, at + 1), key === '-' ? now.slice(0, -1) : now + key];
        at += 1;
      }
    }
    return versions[at];
  },
  quick: (keys) => {
    // The same versions, but each one only knows its last letter and the version it grew from.
    const grown = [{ from: 0, letter: '' }];
    const versions = [0];
    let at = 0;
    for (const key of keys) {
      if (key === '<') at = Math.max(0, at - 1);
      else if (key === '>') at = Math.min(versions.length - 1, at + 1);
      else if (key !== '-' || versions[at] !== 0) {
        const next = key === '-' ? grown[versions[at]].from : grown.length;
        if (key !== '-') grown.push({ from: versions[at], letter: key });
        at += 1;
        versions.length = at;
        versions.push(next);
      }
    }
    const written: string[] = [];
    for (let one = versions[at]; one !== 0; one = grown[one].from) written.push(grown[one].letter);
    return written.reverse().join('');
  },
  random: (random) => [
    Array.from({ length: random(0, 14) }, () => letters[random(0, letters.length - 1)]).join(''),
  ],
  say: (keys) => (keys === 'nada' ? 'No entra ninguna tecla' : `Entra ${keys}`),
  cases: [
    ['ejemplo', text('ab<')],
    ['ejemplo', text('ab<>')],
    ['ejemplo', text('ab-<')],
    ['mejor', text('hola')],
    ['borde', text('')],
    ['borde', text('<<<')],
    ['borde', text('>')],
    ['borde', text('-')],
    ['borde', text('-a<')],
    ['borde', text('a<<b')],
    ['borde', text('a>b')],
    ['tipico', text('ab<c>')],
    ['tipico', text('ab<<c>>')],
    ['borde', text('a<->')],
    ['borde', text('ab<<->>')],
    ['tipico', text('abc--<')],
    ['tipico', text('abc--<<')],
    ['tipico', text('abc--<<<')],
    ['tipico', text('ab-c<<')],
    ['tipico', text('ab-<>')],
    ['tipico', text('ab-<>>')],
    ['borde', text('a-<>-')],
    ['borde', text('a--<')],
    ['tipico', text('ab<-<')],
    ['tipico', text('ab<-<>')],
    ['tipico', text('abc<<>d>')],
    ['tipico', text('abcd<<<>>-<>')],
    ['tipico', text('sol-<<>mar<>--<')],
    ['borde', text('aaa<a>')],
    ['tipico', text('abc<->')],
    ['tipico', text('abcd<<-<>>')],
    ['tipico', text('xy<<>>><<z<>')],
    ['peor', textOf(['a', 100_000])],
    ['peor', textOf(['a', 50_000], ['-', 50_000])],
    ['peor', textOf(['ab-<>', 20_000])],
    ['peor', textOf(['a', 33_333], ['<', 33_333], ['>', 33_333])],
    ['peor', textOf(['a', 40_000], ['<>', 30_000])],
    ['peor', textOf(['<', 50_000], ['a', 50_000])],
  ],
});
