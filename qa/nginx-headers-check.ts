import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { scenarios } from './lib/content-fixtures.ts';
import { type Directive, parseNginx } from './lib/nginx-config.ts';
import { repoRoot } from './lib/sources.ts';

const { test, done } = scenarios('nginx-headers');

const HEADERS_INCLUDE = 'include /etc/nginx/taller/headers.conf';

const read = (file: string): string => readFileSync(path.join(repoRoot, file), 'utf8');
const parse = (file: string): Directive[] => parseNginx(read(file));

const text = (directive: Directive): string => directive.words.join(' ');
const lines = (directives: Directive[]): string[] => directives.map(text);

function allBlocks(directives: Directive[]): Directive[] {
  return directives.flatMap((directive) =>
    directive.children ? [directive, ...allBlocks(directive.children)] : [],
  );
}

function childrenOf(directives: Directive[], opening: string): Directive[] {
  const found = allBlocks(directives).filter((block) => text(block) === opening);
  assert.equal(found.length, 1, `exactly one «${opening}» block`);
  return found[0].children ?? [];
}

test('headers.conf carries the six headers of the contract, on every status', () => {
  assert.deepEqual(lines(parse('docker/nginx/headers.conf')), [
    'add_header Strict-Transport-Security $hsts_value always',
    `add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'nonce-$request_id'; style-src-attr 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'" always`,
    'add_header X-Content-Type-Options nosniff always',
    'add_header Referrer-Policy no-referrer always',
    'add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=(), display-capture=()" always',
    'add_header Cross-Origin-Opener-Policy same-origin always',
  ]);
});

const config = parse('docker/nginx/nginx.conf');
const server = childrenOf(config, 'server');
const http = childrenOf(config, 'http');

test('a block with a header of its own includes the headers it would stop inheriting', () => {
  const owners = [{ words: ['main'], children: config }, ...allBlocks(config)].filter((block) =>
    block.children?.some((child) => child.words[0] === 'add_header'),
  );
  assert.ok(owners.length > 0);
  for (const owner of owners) {
    assert.ok(lines(owner.children ?? []).includes(HEADERS_INCLUDE), text(owner));
  }
  assert.ok(lines(server).includes(HEADERS_INCLUDE), 'the server includes them for the rest');
});

test('the three points that change between modes are included where each mode needs them', () => {
  assert.ok(lines(config).includes('include /etc/nginx/taller.d/main.conf'));
  assert.ok(lines(http).includes('include /etc/nginx/taller.d/http.conf'));
  assert.ok(lines(server).includes('include /etc/nginx/taller.d/server.conf'));
});

test('the local mode listens on 8080 without HSTS and loads no module', () => {
  assert.deepEqual(parse('docker/nginx/taller.d/main.conf'), []);
  assert.deepEqual(lines(parse('docker/nginx/taller.d/server.conf')), ['listen 8080']);
  const [hsts, ...others] = parse('docker/nginx/taller.d/http.conf');
  assert.equal(others.length, 0);
  assert.equal(text(hsts), 'map $scheme $hsts_value');
  assert.deepEqual(lines(hsts.children ?? []), ['default ""']);
});

test('the image puts the included files where nginx.conf looks for them', () => {
  const dockerfile = read('frontend/Dockerfile');
  assert.match(dockerfile, /^COPY docker\/nginx\/headers\.conf \/etc\/nginx\/taller\/$/m);
  assert.match(dockerfile, /^COPY docker\/nginx\/taller\.d\/ \/etc\/nginx\/taller\.d\/$/m);
});

// Nginx takes the first regular expression of a map that matches, in the order they are written.
function isCrossSiteWrite(method: string, site: string): boolean {
  const entries = childrenOf(
    config,
    'map "$request_method:$http_sec_fetch_site" $cross_site_write',
  );
  const value = `${method}:${site}`;
  const match = entries.find(
    ({ words: [pattern] }) => pattern.startsWith('~') && new RegExp(pattern.slice(1)).test(value),
  );
  const fallback = entries.find(({ words: [pattern] }) => pattern === 'default');
  return (match ?? fallback)?.words[1] === '1';
}

test('only a modification declared as coming from another origin is a cross-site write', () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'PROPFIND']) {
    assert.equal(isCrossSiteWrite(method, 'cross-site'), true, `${method} cross-site`);
    assert.equal(isCrossSiteWrite(method, 'same-site'), true, `${method} same-site`);
    for (const site of ['same-origin', 'none', '']) {
      assert.equal(isCrossSiteWrite(method, site), false, `${method} «${site}»`);
    }
  }
  for (const method of ['GET', 'HEAD', 'OPTIONS']) {
    assert.equal(isCrossSiteWrite(method, 'cross-site'), false, `${method} cross-site`);
    assert.equal(isCrossSiteWrite(method, 'same-site'), false, `${method} same-site`);
  }
});

test('a cross-site write gets the CSRF answer of the API before PHP, with the headers', () => {
  const [guard] = server.filter((directive) => directive.words[0] === 'if');
  assert.equal(text(guard), 'if ($cross_site_write)');
  assert.deepEqual(lines(guard.children ?? []), ['return 419']);
  assert.ok(lines(server).includes('error_page 419 = @csrf_rejected'));
  assert.deepEqual(lines(childrenOf(server, 'location @csrf_rejected')), [
    'access_log /dev/stdout api',
    'types',
    'default_type application/json',
    HEADERS_INCLUDE,
    `return 419 '{"message":"La página venció: recargala e intentá de nuevo.","code":"csrf_token_mismatch"}'`,
  ]);
});

test('a limit answers the same JSON on any location, not only under /api/', () => {
  assert.ok(lines(server).includes('error_page 429 = @too_many_requests'));
  assert.deepEqual(lines(childrenOf(server, 'location @too_many_requests')), [
    'access_log /dev/stdout api',
    'types',
    'default_type application/json',
    HEADERS_INCLUDE,
    'add_header Retry-After 1 always',
    `return 429 '{"message":"Demasiados intentos. Esperá un momento antes de volver a probar.","code":"too_many_requests"}'`,
  ]);
});

test('the HTML gets the nonce of its own response and no validator', () => {
  assert.deepEqual(lines(childrenOf(server, 'location = /index.html')), [
    'etag off',
    'if_modified_since off',
    "sub_filter '__CSP_NONCE__' '$request_id'",
    'sub_filter_once off',
    'add_header Cache-Control "no-cache" always',
    HEADERS_INCLUDE,
  ]);
});

// Without `always`, a 404 during a deploy would not be kept for a year by whoever asked for it.
test('a hashed file is cached for a year only when it is served', () => {
  assert.deepEqual(lines(childrenOf(server, 'location ^~ /assets/')), [
    'add_header Cache-Control "public, max-age=31536000, immutable"',
    HEADERS_INCLUDE,
    'try_files $uri =404',
  ]);
});

test('the four API blocks differ only in their body limit', () => {
  const withoutBodyLimit = (opening: string): string[] =>
    lines(childrenOf(server, opening)).filter((line) => !line.startsWith('client_max_body_size '));
  const general = withoutBodyLimit('location ^~ /api/');
  assert.ok(general.includes(HEADERS_INCLUDE));
  assert.ok(general.includes('limit_req zone=api burst=400 nodelay'));
  for (const opening of [
    'location ^~ /api/runs',
    'location = /api/sync',
    'location = /api/progress/import',
  ]) {
    assert.deepEqual(withoutBodyLimit(opening), general, opening);
  }
});

test('one address has a ceiling of connections and slow clients have a deadline', () => {
  assert.ok(lines(http).includes('limit_conn_zone $binary_remote_addr zone=perip:10m'));
  assert.ok(lines(http).includes('limit_conn_status 429'));
  assert.ok(lines(server).includes('limit_conn perip 800'));
  assert.ok(lines(http).includes('client_header_timeout 10s'));
  assert.ok(lines(http).includes('client_body_timeout 20s'));
  assert.ok(lines(http).includes('send_timeout 30s'));
  assert.ok(lines(http).includes('keepalive_timeout 30s'));
  assert.ok(lines(http).includes('reset_timedout_connection on'));
  assert.deepEqual(lines(childrenOf(config, 'events')), ['worker_connections 1024']);
});

done();
