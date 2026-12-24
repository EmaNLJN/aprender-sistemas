export interface Directive {
  words: string[];
  children?: Directive[];
}

const TOKEN = /#[^\n]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[{};]|[^\s{};"'#]+/g;

// Comments and quoted strings are whole tokens: a brace or a semicolon inside them closes nothing.
export function parseNginx(source: string): Directive[] {
  const stack: Directive[][] = [[]];
  let words: string[] = [];
  for (const [token] of source.matchAll(TOKEN)) {
    if (token.startsWith('#')) continue;
    if (token === ';') {
      stack.at(-1)?.push({ words });
      words = [];
    } else if (token === '{') {
      const children: Directive[] = [];
      stack.at(-1)?.push({ words, children });
      stack.push(children);
      words = [];
    } else if (token === '}') {
      stack.pop();
    } else {
      words.push(token);
    }
  }
  if (stack.length !== 1 || words.length > 0) throw new Error('unbalanced nginx configuration');
  return stack[0];
}
