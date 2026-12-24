import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot } from './lib/sources.ts';

// What `script-src 'self'; style-src 'self' 'nonce-…'` of specs/008-c4-exposicion/contracts/http.md
// blocks (MDN, CSP script-src and style-src). style="…" and style.cssText stay allowed by
// style-src-attr 'unsafe-inline' (FR-017).
const FORBIDDEN_PATTERNS: ReadonlyArray<readonly [rule: string, pattern: RegExp]> = [
  ['inline <script>', /<script\b(?![^>]*\bsrc=)/gi],
  ['external <script>', /<script\b[^>]*\bsrc=["']?(?:[a-z]+:|\/\/)/gi],
  ['inline <style>', /<style\b/gi],
  // An HTML attribute: no spaces around «=» and no brace, unlike a JS assignment or a JSX prop.
  ['inline event handler', /(?<=[\s"'`])on[a-z]+=(?=["'$\\]|\w)/gi],
  ['inline event handler', /setAttribute\(\s*["'`]on/gi],
  ['eval', /(?<![\w$.]|\.\s)(?:(?:window|globalThis|self)\.)?eval\s*\(/g],
  ['new Function', /(?<![\w$.])Function\s*\(/g],
  ['<style> built by a script', /\bcreateElement\(\s*["'`]style["'`]/gi],
  ['javascript: URL', /(?:["'`]|=)\s*javascript:/gi],
  // Only a file of the own origin can be a worker: a literal path or new URL(…).
  ['blob: script', /\bnew\s+(?:Shared)?Worker\s*\((?!\s*(?:new\s+URL\(|["'`]\.{0,2}\/))/g],
  [
    'blob: script',
    /(?:\bscript\w*\.src\s*=|\bimport\s*\()[^;\n]*(?:createObjectURL|blob:|data:)/gi,
  ],
];

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

function findCspViolations(file: string, text: string): string[] {
  return FORBIDDEN_PATTERNS.flatMap(([rule, pattern]) =>
    [...text.matchAll(pattern)].map((match) => `${file}:${lineOf(text, match.index)}: ${rule}`),
  );
}

let passed = 0;
let failed = 0;
function test(name: string, run: () => void): void {
  try {
    run();
    passed++;
    console.log('PASS ' + name);
  } catch (error) {
    failed++;
    console.error('FAIL ' + name + '\n' + (error instanceof Error ? error.message : String(error)));
  }
}

// Each forbidden fixture puts the offending code on its second line.
const FORBIDDEN: ReadonlyArray<readonly [name: string, file: string, line: string, rule: string]> =
  [
    [
      'an inline script in a page',
      'dist/index.html',
      '<script>start();</script>',
      'inline <script>',
    ],
    [
      'an external script in a page',
      'dist/index.html',
      '<script src="https://cdn.test/a.js"></script>',
      'external <script>',
    ],
    [
      'a script written through innerHTML',
      'frontend/app.js',
      "host.innerHTML = '<script>start()</script>';",
      'inline <script>',
    ],
    [
      'an inline style element',
      'dist/index.html',
      '<style>body{color:red}</style>',
      'inline <style>',
    ],
    [
      'a style element in a template',
      'frontend/app.js',
      'return `<style>.a{}</style>`;',
      'inline <style>',
    ],
    [
      'a handler in a template',
      'frontend/lab.js',
      'return `<button type="button" onclick="run(${id})">`;',
      'inline event handler',
    ],
    [
      'an unquoted handler in a page',
      'dist/index.html',
      '<body onload=start()>',
      'inline event handler',
    ],
    [
      'a handler with an interpolated value',
      'frontend/lab.js',
      'return `<img alt="" onerror=${fallback}>`;',
      'inline event handler',
    ],
    [
      'a handler set as an attribute',
      'frontend/src/shared/lib/a.ts',
      "button.setAttribute('onclick', 'run()');",
      'inline event handler',
    ],
    ['eval', 'frontend/src/shared/lib/a.ts', 'return eval(source);', 'eval'],
    ['eval through window', 'frontend/app.js', 'window.eval(source);', 'eval'],
    [
      'the Function constructor',
      'frontend/src/shared/lib/a.ts',
      "return new Function('return 1');",
      'new Function',
    ],
    [
      'the Function constructor without new',
      'frontend/src/shared/lib/a.ts',
      "return Function('return 1');",
      'new Function',
    ],
    [
      'a style element built by a script',
      'frontend/app.js',
      "document.head.append(document.createElement('style'));",
      '<style> built by a script',
    ],
    [
      'a javascript: URL in markup',
      'frontend/app.js',
      'return `<a href="javascript:run()">`;',
      'javascript: URL',
    ],
    [
      'a javascript: URL in code',
      'frontend/src/pages/a/ui/A.tsx',
      "location.href = 'javascript:void 0';",
      'javascript: URL',
    ],
    [
      'a worker from a blob URL',
      'frontend/src/shared/lib/a.ts',
      'const worker = new Worker(URL.createObjectURL(code));',
      'blob: script',
    ],
    [
      'a shared worker from a variable',
      'frontend/src/shared/lib/a.ts',
      'const worker = new SharedWorker(url);',
      'blob: script',
    ],
    [
      'a script element fed by a blob',
      'frontend/src/shared/lib/a.ts',
      'script.src = URL.createObjectURL(code);',
      'blob: script',
    ],
    [
      'a module imported from a blob',
      'frontend/src/shared/lib/a.ts',
      'await import(URL.createObjectURL(code));',
      'blob: script',
    ],
  ];

for (const [name, file, line, rule] of FORBIDDEN) {
  test(`reports ${name}`, () => {
    assert.deepEqual(findCspViolations(file, `\n${line}\n`), [`${file}:2: ${rule}`]);
  });
}

test('a clean page and clean sources give no violations', () => {
  const clean: Record<string, string> = {
    'dist/index.html': [
      '<meta property="csp-nonce" nonce="__CSP_NONCE__">',
      '<script type="module" crossorigin src="/assets/index-AbCd1234.js" nonce="__CSP_NONCE__"></script>',
      '<a href="#recorrido" style="color: red">',
    ].join('\n'),
    'frontend/src/index.html': '<script type="module" src="./app/main.tsx"></script>',
    'frontend/app.js': 'return `<div class="bar" style="width:${value}%">`;',
    'frontend/src/shared/lib/celebration.ts': "canvas.style.cssText = 'position:fixed';",
    'frontend/src/shared/lib/download-file.ts': 'anchor.href = URL.createObjectURL(blob);',
    'frontend/src/pages/a/ui/A.tsx': '<button onClick={() => run()} style={{ width }}>',
    'frontend/src/shared/lib/b.ts': [
      'element.onclick = run;',
      'const online = navigator.onLine;',
      'const value = model.evaluate(node);',
      'const worker = new Worker(new URL("./task.ts", import.meta.url));',
      'const url = `/?only=${id}`;',
    ].join('\n'),
  };
  const violations = Object.entries(clean).flatMap(([file, text]) => findCspViolations(file, text));
  assert.deepEqual(violations, []);
});

const OWN_CODE = /\.(?:ts|tsx|js|html)$/;
// Specs and their setup are not shipped, and hold the forbidden text on purpose.
const NOT_SHIPPED = /\.spec\.tsx?$/;

function ownSources(directory: string): string[] {
  return fs
    .readdirSync(path.join(repoRoot, directory), { withFileTypes: true })
    .flatMap((entry) => {
      const file = `${directory}/${entry.name}`;
      if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : ownSources(file);
      return OWN_CODE.test(entry.name) && !NOT_SHIPPED.test(entry.name) ? [file] : [];
    });
}

test('the built page and the own sources of the views respect the policy', () => {
  const legacy = fs
    .readdirSync(path.join(repoRoot, 'frontend'))
    .filter((name) => name.endsWith('.js'))
    .map((name) => `frontend/${name}`);
  const files = ['dist/index.html', ...legacy, ...ownSources('frontend/src')];
  assert(files.length > 100 && legacy.length > 0, `too few files scanned: ${files.length}`);
  const violations = files.flatMap((file) =>
    findCspViolations(file, fs.readFileSync(path.join(repoRoot, file), 'utf8')),
  );
  assert.deepEqual(violations, [], violations.join('\n'));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
