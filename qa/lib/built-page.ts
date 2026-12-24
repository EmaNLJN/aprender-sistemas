import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { repoRoot } from './sources.ts';

export interface BuiltScript {
  readonly name: string;
  readonly source: string;
  readonly url: string;
}

export interface BuiltPage {
  readonly html: string;
  readonly scripts: readonly BuiltScript[];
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
export function readBuiltPage(root: string = repoRoot): BuiltPage {
  const html = readFileSync(path.join(root, 'dist', 'index.html'), 'utf8');
  const scripts = linkedFiles(html, SCRIPT_SOURCE, root);
  const styles = linkedFiles(html, STYLESHEET_SOURCE, root);
  const bootText = [html, ...[...scripts, ...styles].map((file) => file.source)].join('\n');
  const bootSize = [...scripts, ...styles].reduce(
    (size, file) => size + file.source.length,
    html.length,
  );
  return { html, scripts, bootText, bootSize };
}

export async function evaluateBuiltPage(page: BuiltPage, context: vm.Context): Promise<void> {
  for (const script of page.scripts) {
    const module = new vm.SourceTextModule(script.source, {
      context,
      identifier: script.name,
      initializeImportMeta(meta) {
        meta.url = script.url;
      },
      importModuleDynamically() {
        throw new Error('la salida usa import() dinámico real: la compuerta no lo espera');
      },
    });
    await module.link(() => {
      throw new Error(`${script.name} importa otro archivo: lo resuelve evaluateBuiltPage`);
    });
    await module.evaluate();
  }
}
