import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from './sources.ts';

export interface BuiltScript {
  readonly name: string;
  readonly source: string;
  readonly url: string;
}

export interface BuiltPage {
  readonly html: string;
  readonly scripts: readonly BuiltScript[];
  readonly scriptsApart: readonly BuiltScript[];
  readonly bootText: string;
  readonly bootSize: number;
}

const SCRIPT_SOURCE = /<script\b[^>]*\bsrc="([^"]+)"/g;
const STYLESHEET_SOURCE = /<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/g;
const BUILT_PAGE_URL = 'http://taller.test/';

function linkedFiles(html: string, pattern: RegExp, root: string) {
  return [...html.matchAll(pattern)].map((match) => {
    const url = new URL(match[1], BUILT_PAGE_URL);
    const name = `dist${url.pathname}`;
    return { name, source: readFileSync(path.join(root, name), 'utf8'), url: url.href };
  });
}

// bootText and bootSize cover what the browser downloads to start: the HTML, its module and its sheet.
// scriptsApart are the modules that it asks for later (ADR 0011 and 0013).
export function readBuiltPage(root: string = repoRoot): BuiltPage {
  const html = readFileSync(path.join(root, 'dist', 'index.html'), 'utf8');
  const scripts = linkedFiles(html, SCRIPT_SOURCE, root);
  const styles = linkedFiles(html, STYLESHEET_SOURCE, root);
  const bootText = [html, ...[...scripts, ...styles].map((file) => file.source)].join('\n');
  const bootSize = [...scripts, ...styles].reduce(
    (size, file) => size + file.source.length,
    html.length,
  );
  const atStart = new Set(scripts.map((script) => script.name));
  const scriptsApart = readdirSync(path.join(root, 'dist', 'assets'))
    .map((file) => `dist/assets/${file}`)
    .filter((name) => name.endsWith('.js') && !atStart.has(name))
    .map((name) => ({
      name,
      source: readFileSync(path.join(root, name), 'utf8'),
      url: new URL(name.slice('dist'.length), BUILT_PAGE_URL).href,
    }));
  return { html, scripts, scriptsApart, bootText, bootSize };
}
