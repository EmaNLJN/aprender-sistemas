import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { scenarios } from './lib/content-fixtures.ts';
import { repoRoot } from './lib/sources.ts';

const { test, done } = scenarios('nginx-api-blocks');

const config = readFileSync(path.join(repoRoot, 'docker/nginx/nginx.conf'), 'utf8');

const cappedLocations = [
  { name: 'runs', opening: 'location = /api/runs {', size: '192k' },
  { name: 'sync', opening: 'location = /api/sync {', size: '2m' },
  { name: 'progress import', opening: 'location = /api/progress/import {', size: '24m' },
];

const GENERAL_LIMIT = 'client_max_body_size 32k;';

function directivesOf(opening: string): string[] {
  const start = config.indexOf(opening);
  assert.notEqual(start, -1, `${opening} is missing from nginx.conf`);
  const bodyStart = start + opening.length;
  const bodyEnd = config.indexOf('\n        }', bodyStart);
  assert.notEqual(bodyEnd, -1, `${opening} has no closing brace`);
  return config
    .slice(bodyStart, bodyEnd)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

const apiDirectives = directivesOf('location ^~ /api/ {');

for (const { name, opening, size } of cappedLocations) {
  const bodyLimit = `client_max_body_size ${size};`;

  test(`the ${name} location caps the body at ${size} and the general API location does not`, () => {
    assert.equal(directivesOf(opening).filter((line) => line === bodyLimit).length, 1);
    assert.equal(apiDirectives.includes(bodyLimit), false);
  });

  test(`the ${name} location repeats the API directives in the same order`, () => {
    const withGeneralLimit = directivesOf(opening).map((line) =>
      line === bodyLimit ? GENERAL_LIMIT : line,
    );
    assert.ok(apiDirectives.includes(GENERAL_LIMIT));
    assert.deepEqual(withGeneralLimit, apiDirectives);
  });
}

test('a php that went away is answered well within the 20 s that a start waits for the content', () => {
  const [, seconds = ''] = /^ {4}fastcgi_connect_timeout (\d+)s;$/m.exec(config) ?? [];
  assert.ok(Number(seconds) > 0 && Number(seconds) <= 5, `fastcgi_connect_timeout is "${seconds}"`);
});

test('the CSP lets the page connect only to its own origin (A4 FR-032)', () => {
  const headers = readFileSync(path.join(repoRoot, 'docker/nginx/headers.conf'), 'utf8');
  const policies = [
    ...headers.matchAll(/^add_header Content-Security-Policy "([^"]+)" always;$/gm),
  ];
  assert.equal(policies.length, 1, 'headers.conf declares one policy');
  assert.doesNotMatch(config, /add_header Content-Security-Policy/);
  const connect = policies[0][1]
    .split(';')
    .map((directive) => directive.trim())
    .filter((directive) => directive.startsWith('connect-src'));
  assert.deepEqual(connect, ["connect-src 'self'"]);
});

done();
