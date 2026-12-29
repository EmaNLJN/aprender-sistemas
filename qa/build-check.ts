import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { type BuiltPage, readBuiltPage } from './lib/built-page.ts';
import {
  contentVersion,
  curriculumDocumentText,
  curriculumMarkers,
} from './lib/content-document.ts';
import { repoRoot as root } from './lib/sources.ts';
import { KERNEL_KIT_FILE, kernelKitArchive } from '../tools/content/kernel-kit.ts';

const BOOT_SIZE_LIMIT = 1500000;
// The modules that the page asks for later, by the name of their file, with texts that only they carry.
const MODULES_APART = [
  {
    // What only an admin reads: «Cuentas», «Invitaciones» and «Uso del taller» (ADR 0011).
    file: 'admin',
    content: 'the administration',
    limit: 150000,
    texts: ['Cuentas del taller, por nombre', 'Crear las invitaciones', 'Vistas de Uso del taller'],
  },
  {
    // The scenes that can be played with: a panel of each group (ADR 0013).
    file: 'playground',
    content: 'the scenes of the exercises',
    limit: 150000,
    texts: ['Tocar el timbre', 'Buscar en el mapa que sigue', 'Usar la que sigue'],
  },
] as const;
// FR-020: a bigger HTML embeds code or the curriculum again.
const HTML_SIZE_LIMIT = 20000;
// Vite's html.cspNonce placeholder: Nginx replaces it on each response (research R8).
const NONCE = 'nonce="__CSP_NONCE__"';
const NOTICES = ['EDITOR-LICENSES.txt', 'THIRD-PARTY-NOTICES.txt'];
const TYPEFACES = ['jetbrains-mono', 'urbanist'];
// Nginx serves the whole directory, so anything else in it would be public.
const TOP_LEVEL = [...NOTICES, 'assets', 'index.html', 'kits'];

const dist = path.join(root, 'dist');

function assertPublishedAssets(): void {
  const directory = path.join(dist, 'assets');
  assert(fs.existsSync(directory), 'dist/assets is missing: the page is still a single document');
  const assets = fs.readdirSync(directory);
  const scripts = assets.filter((name) => name.endsWith('.js'));
  const styles = assets.filter((name) => name.endsWith('.css'));
  const typefaces = assets.filter((name) => name.endsWith('.woff2'));
  assert.equal(
    scripts.length,
    1 + MODULES_APART.length,
    `dist/assets must hold the module of the start, the administration and the scenes, and holds ${scripts.join(', ')}`,
  );
  assert.equal(styles.length, 1, 'dist/assets must hold one stylesheet');
  assert.deepEqual(
    typefaces.map((name) => name.split('-latin-')[0]).sort(),
    TYPEFACES,
    'dist/assets must hold the Latin files of the two typefaces (ADR 0012)',
  );
  assert.deepEqual(
    assets.sort(),
    [...scripts, ...styles, ...typefaces].sort(),
    'dist/assets holds nothing else',
  );
  assert.deepEqual(fs.readdirSync(dist).sort(), TOP_LEVEL, 'dist holds only what is published');
  assert.deepEqual(
    fs.readdirSync(path.join(dist, 'kits')),
    [path.basename(KERNEL_KIT_FILE)],
    'dist/kits holds only the kernel kit',
  );
  assert(
    fs.readFileSync(path.join(dist, KERNEL_KIT_FILE)).equals(kernelKitArchive()),
    `dist/${KERNEL_KIT_FILE} must carry the kit of content/kernel-kit`,
  );
  for (const name of [...scripts, ...styles, ...typefaces]) {
    assert.match(name, /-[\w-]{8}\.(js|css|woff2)$/, `${name} must carry the hash of its content`);
  }
}

function assertNothingInline(html: string): void {
  assert(!/<style\b/i.test(html), 'no inline <style>: the policy admits only linked sheets');
  for (const [tag, attributes, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    assert(/\bsrc=/.test(attributes) && body.trim() === '', `no inline <script>: ${tag}`);
  }
  assert(
    !/<link\b[^>]*\brel="modulepreload"/.test(html),
    'no module preload: the page starts with one module',
  );
}

function assertLocalReferences(html: string): void {
  for (const [, reference] of html.matchAll(/\s(?:src|href)="([^"]*)"/g)) {
    assert(!/^(?:[a-z][a-z+.-]*:|\/\/)/i.test(reference), `no external src or href: ${reference}`);
    const file = reference.split(/[?#]/)[0];
    if (file !== '') {
      assert(fs.existsSync(path.join(dist, file)), `dist must hold ${file}, named by the HTML`);
    }
  }
}

function assertNonceTags(html: string): void {
  const viteTags = {
    'module script': /<script type="module"[^>]*\bsrc="\/assets\/[^"]+\.js"[^>]*>/g,
    stylesheet: /<link rel="stylesheet"[^>]*\bhref="\/assets\/[^"]+\.css"[^>]*>/g,
    'csp-nonce meta': /<meta property="csp-nonce"[^>]*>/g,
  };
  for (const [name, pattern] of Object.entries(viteTags)) {
    const tags = html.match(pattern) ?? [];
    assert.equal(tags.length, 1, `dist/index.html must have one ${name}`);
    assert(tags[0].includes(NONCE), `the ${name} must carry ${NONCE}`);
  }
}

function assertParsesAsModule(script: { name: string; source: string }): void {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'build-check-'));
  const file = path.join(directory, 'script.mjs');
  try {
    fs.writeFileSync(file, script.source);
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    assert.equal(result.status, 0, `${script.name} must parse as a module: ${result.stderr}`);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

function assertModulesApart(page: BuiltPage): void {
  assert.equal(page.scripts.length, 1, 'the page starts with one module');
  for (const { file, content, limit, texts } of MODULES_APART) {
    const apart = page.scriptsApart.find(({ name }) => name.startsWith(`dist/assets/${file}-`));
    assert(apart, `${content} must travel apart, in ${file}`);
    for (const text of texts) {
      assert(apart.source.includes(text), `${file} must carry «${text}»`);
      assert(!page.bootText.includes(text), `«${text}» must not travel at the start`);
    }
    assert(
      apart.source.length < limit,
      `${content} weighs ${apart.source.length} characters and the limit is ${limit}`,
    );
  }
}

function assertRetainedLicenses(page: BuiltPage): void {
  const bundle = page.scripts.map((script) => script.source).join('\n');
  assert(bundle.includes('Permission is hereby granted'), 'editor license retained');
  assert(bundle.includes('Copyright (c) Meta Platforms'), 'React license retained in the bundle');
  assert(/Copyright \(c\) \d{4} Arjun Barrett/.test(bundle), 'fflate license retained');
  for (const notice of NOTICES) {
    assert(
      fs
        .readFileSync(path.join(dist, notice))
        .equals(fs.readFileSync(path.join(root, 'frontend', notice))),
      `dist must carry ${notice} with the frontend bytes`,
    );
  }
}

function assertContentStaysOutside(page: BuiltPage): void {
  const everyText = [page.bootText, ...page.scriptsApart.map((script) => script.source)].join('\n');
  assert(
    !/play\.rust-lang\.org|play\.golang\.org|go\.dev\/play/.test(everyText),
    'the page names no public Playground (A4 SC-003)',
  );
  assert(
    !fs.existsSync(path.join(dist, 'content')),
    'dist/content must not exist: the content comes from the API (A3)',
  );
  const curriculumText = curriculumDocumentText();
  for (const { family, markers } of curriculumMarkers()) {
    for (const marker of markers) {
      assert(
        curriculumText.includes(marker),
        `marker «${marker}» of ${family} must be in build/curriculum.json`,
      );
      assert(
        !everyText.includes(marker),
        `marker «${marker}» of ${family} must not be in the page: the curriculum comes from the API`,
      );
    }
  }
  assert(
    !everyText.includes(contentVersion()),
    'the page must not carry a content version: the session gives it (A3 FR-013)',
  );
}

const source = fs.readFileSync(path.join(root, 'frontend', 'src', 'index.html'), 'utf8');
assert(
  source.includes('type="module" src="./app/main.tsx"'),
  'Vite source must use the TypeScript ESM entry',
);

assertPublishedAssets();
const page = readBuiltPage();
assert.equal(
  (page.html.match(/<!DOCTYPE html>/gi) || []).length,
  1,
  'bundle must not duplicate the document',
);
assertNothingInline(page.html);
assertLocalReferences(page.html);
assertNonceTags(page.html);
[...page.scripts, ...page.scriptsApart].forEach(assertParsesAsModule);
assertModulesApart(page);
assertRetainedLicenses(page);
assert(
  page.html.length <= HTML_SIZE_LIMIT,
  `dist/index.html weighs ${page.html.length} characters and the limit is ${HTML_SIZE_LIMIT}`,
);
assert(
  page.bootSize < BOOT_SIZE_LIMIT,
  `the page weighs ${page.bootSize} characters and the limit is ${BOOT_SIZE_LIMIT}: the curriculum must not travel inside the HTML`,
);
assertContentStaysOutside(page);
const sizesApart = page.scriptsApart.map(({ name, source }) => `${name}: ${source.length}`);
console.log(
  `Vite produced the module of the start, the modules apart and one stylesheet, with retained licenses (boot size ${page.bootSize}, ${sizesApart.join(', ')}). PASS`,
);
