import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { scenarios } from './lib/content-fixtures.ts';
import { type Directive, parseNginx } from './lib/nginx-config.ts';
import { repoRoot } from './lib/sources.ts';

const { test, done } = scenarios('nginx-public');

const publicDirectory = path.join(repoRoot, 'docker/nginx/public');
const HEADERS_INCLUDE = 'include /etc/nginx/taller/headers.conf';

const read = (file: string): string => readFileSync(path.join(publicDirectory, file), 'utf8');

const EXAMPLE: Record<string, string> = {
  TALLER_DOMAIN: 'taller.test',
  ACME_CONTACT: 'admin@taller.test',
  ACME_DIRECTORY_URL: 'https://acme.test/dir',
  ACME_CHALLENGE: 'http-01',
  ACME_PROFILE_LINE: 'profile tlsserver;',
  ACME_TRUSTED_CA_LINE: '',
  HSTS_MAX_AGE: '300',
};

function substitutedVariables(): string[] {
  const list = /^vars='([^']*)'$/m.exec(read('entrypoint.sh'))?.[1] ?? '';
  return [...list.matchAll(/\$\{(\w+)\}/g)].map((match) => match[1]);
}

// Like envsubst with a list: only the listed variables are replaced.
function render(...names: string[]): string {
  let text = names.map((name) => read(`${name}.conf.template`)).join('');
  for (const variable of substitutedVariables()) {
    text = text.replaceAll('${' + variable + '}', EXAMPLE[variable]);
  }
  return text;
}

const variants = {
  acme: { http: render('http', 'http-acme'), server: render('server', 'server-acme') },
  static: { http: render('http'), server: render('server', 'server-static') },
};

const words = (directive: Directive): string => directive.words.join(' ');
const lines = (directives: Directive[] = []): string[] => directives.map(words);

function serversOf(http: string): Directive[][] {
  return parseNginx(http)
    .filter((directive) => words(directive) === 'server')
    .map((directive) => directive.children ?? []);
}

function serverListening(http: string, listen: string): Directive[] {
  const found = serversOf(http).filter((server) => lines(server).includes(`listen ${listen}`));
  assert.equal(found.length, 1, `exactly one server with «listen ${listen}»`);
  return found[0];
}

test('the entrypoint replaces every variable the templates use, and no other', () => {
  const used = readdirSync(publicDirectory)
    .filter((file) => file.endsWith('.template'))
    .flatMap((file) => [...read(file).matchAll(/\$\{(\w+)\}/g)].map((match) => match[1]));
  assert.deepEqual([...new Set(used)].sort(), substitutedVariables().sort());
  assert.deepEqual(substitutedVariables().sort(), Object.keys(EXAMPLE).sort());
});

test('both variants render the server and the TLS settings of the contract', () => {
  for (const [name, { http, server }] of Object.entries(variants)) {
    assert.doesNotMatch(http + server, /\$\{/, name);
    const own = lines(parseNginx(server));
    assert.ok(own.includes('server_name taller.test'), name);
    assert.ok(own.includes('listen 8443 ssl'), name);
    assert.ok(own.includes('http2 on'), name);
    // Set in http{}, so the server that rejects other names applies them too.
    const global = lines(parseNginx(http));
    assert.ok(global.includes('ssl_protocols TLSv1.2 TLSv1.3'), name);
    assert.ok(
      global.includes(
        'ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:' +
          'ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:' +
          'ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305',
      ),
      name,
    );
    assert.ok(global.includes('ssl_session_tickets off'), name);
    assert.ok(global.includes('ssl_prefer_server_ciphers off'), name);
  }
});

const http = variants.acme.http;

test('another name gets no certificate and no application', () => {
  const tls = lines(serverListening(http, '8443 ssl default_server'));
  assert.ok(tls.includes('ssl_reject_handshake on'));
  assert.ok(tls.includes('return 421'));
  // Nginx answers a malformed request here by itself, before `return`.
  assert.deepEqual(lines(serverListening(http, '8080 default_server')), [
    'listen 8080 default_server',
    'access_log /dev/stdout api',
    HEADERS_INCLUDE,
    'return 444',
  ]);
});

test('port 80 redirects to the configured name, never to the one the client sent', () => {
  const redirecting = serverListening(http, '8080');
  const returns = redirecting
    .flatMap((directive) => directive.children ?? [])
    .filter((directive) => directive.words[0] === 'return');
  assert.deepEqual(lines(returns), ['return 301 https://taller.test$request_uri']);
  for (const file of readdirSync(publicDirectory)) {
    if (file.endsWith('.template')) assert.doesNotMatch(read(file), /\$(http_)?host\b/, file);
  }
});

// `return` answers in the rewrite phase, before limit_conn looks; try_files runs after it.
test('the redirect counts connections with the same ceiling as the application', () => {
  const config = parseNginx(readFileSync(path.join(repoRoot, 'docker/nginx/nginx.conf'), 'utf8'));
  const ceiling = lines(
    config
      .find((directive) => words(directive) === 'http')
      ?.children?.find((directive) => words(directive) === 'server')?.children,
  ).find((line) => line.startsWith('limit_conn '));
  assert.ok(ceiling);
  const redirecting = serverListening(http, '8080');
  assert.ok(lines(redirecting).includes(ceiling));
  assert.ok(!redirecting.some((directive) => directive.words[0] === 'return'));
});

test('HSTS travels over HTTPS alone, with the configured age and nothing else', () => {
  const hsts = parseNginx(http).find((directive) => words(directive) === 'map $scheme $hsts_value');
  assert.deepEqual(lines(hsts?.children), ['https "max-age=300"', 'default ""']);
});

test('every public server sends the security headers', () => {
  const servers = serversOf(http);
  assert.equal(servers.length, 4);
  for (const server of servers) {
    assert.ok(lines(server).includes(HEADERS_INCLUDE), lines(server).join('; '));
  }
});

test('health is answered on a port that is not published', () => {
  const health = serverListening(http, '127.0.0.1:8081');
  const location = health.find((directive) => words(directive) === 'location = /healthz');
  assert.ok(lines(location?.children).includes("return 200 'ok\\n'"));
});

test('each variant takes its certificate from one source', () => {
  const acme = lines(parseNginx(variants.acme.server));
  assert.ok(acme.includes('acme_certificate letsencrypt key=ecdsa:256'));
  assert.ok(acme.includes('ssl_certificate $acme_certificate'));
  assert.doesNotMatch(variants.acme.server, /\/run\/taller-tls/);
  const fixed = lines(parseNginx(variants.static.server));
  assert.ok(fixed.includes('ssl_certificate /run/taller-tls/tls.crt'));
  assert.ok(fixed.includes('ssl_certificate_key /run/taller-tls/tls.key'));
  assert.doesNotMatch(variants.static.server + variants.static.http, /acme/);
});

const certificates = mkdtempSync(path.join(tmpdir(), 'taller-tls-'));

function validate(overrides: Record<string, string>): { status: number | null; message: string } {
  const result = spawnSync(
    'sh',
    ['-c', '. "$1"; validate_env', 'sh', path.join(publicDirectory, 'validate.sh')],
    {
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        TALLER_DOMAIN: 'taller.test',
        ACME_CONTACT: 'admin@taller.test',
        ACME_ACCEPT_TOS: 'yes',
        TALLER_TLS_DIR: certificates,
        ...overrides,
      },
    },
  );
  return { status: result.status, message: result.stderr };
}

test('the example variables are accepted, with a static certificate too', () => {
  assert.deepEqual(validate({}), { status: 0, message: '' });
  writeFileSync(path.join(certificates, 'tls.crt'), '');
  writeFileSync(path.join(certificates, 'tls.key'), '');
  assert.deepEqual(validate({ TLS_SOURCE: 'static' }), { status: 0, message: '' });
  rmSync(path.join(certificates, 'tls.key'));
});

test('a value that is wrong, or could add a directive, stops with 64 and says which', () => {
  const rejected: [string, string][] = [
    ['TALLER_DOMAIN', 'taller.test;'],
    ['TALLER_DOMAIN', 'Taller.test'],
    ['TALLER_DOMAIN', 'taller.test\nreturn'],
    ['ACME_CONTACT', 'admin'],
    ['ACME_CONTACT', 'admin@taller.test;{'],
    ['ACME_CONTACT', "admin'@taller.test"],
    ['ACME_CONTACT', 'admin"@taller.test'],
    ['ACME_CONTACT', '$uri@taller.test'],
    ['ACME_ACCEPT_TOS', 'no'],
    ['ACME_DIRECTORY_URL', 'http://acme.test/dir'],
    ['ACME_DIRECTORY_URL', 'https://acme.test/dir;x'],
    ['ACME_DIRECTORY_URL', 'https://acme.test/dir x'],
    ['ACME_DIRECTORY_URL', 'https://acme.test/dir$uri'],
    ['ACME_DIRECTORY_URL', 'https://acme.test/dir"x'],
    ['ACME_CHALLENGE', 'dns-01'],
    ['ACME_CHALLENGE', 'http-01; x'],
    ['ACME_PROFILE', 'x; y'],
    ['ACME_TRUSTED_CA', '/ca;'],
    ['ACME_TRUSTED_CA', '/no/such/file'],
    ['HSTS_MAX_AGE', 'abc'],
    ['HSTS_MAX_AGE', '300; preload'],
    ['TLS_SOURCE', 'otro'],
    ['TLS_SOURCE', 'static'],
  ];
  for (const [name, value] of rejected) {
    const { status, message } = validate({ [name]: value });
    assert.equal(status, 64, `${name}=${value}`);
    assert.match(message, /^Configuración pública inválida: /, `${name}=${value}`);
    assert.ok(message.includes(name), `${name}=${value}: ${message}`);
  }
});

// The entrypoint with its directories moved here, and a fake nginx that says when it is reached.
test('the entrypoint reaches Nginx only with a valid configuration', () => {
  const bin = path.join(certificates, 'bin');
  mkdirSync(bin);
  writeFileSync(path.join(bin, 'nginx'), '#!/bin/sh\necho "nginx $*"\n', { mode: 0o755 });
  writeFileSync(path.join(bin, 'envsubst'), '#!/bin/sh\ncat\n', { mode: 0o755 });
  const entrypoint = path.join(certificates, 'entrypoint.sh');
  writeFileSync(
    entrypoint,
    read('entrypoint.sh')
      .replace(/^src=.*$/m, `src='${publicDirectory}'`)
      .replace(/^out=.*$/m, `out='${certificates}'`),
  );
  const start = (domain: string) =>
    spawnSync('sh', [entrypoint], {
      encoding: 'utf8',
      env: {
        PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}`,
        TALLER_DOMAIN: domain,
        ACME_CONTACT: 'admin@taller.test',
        ACME_ACCEPT_TOS: 'yes',
      },
    });
  assert.equal(start('taller.test').stdout, 'nginx -t\nnginx -g daemon off;\n');
  const refused = start('taller.test;');
  assert.equal(refused.status, 64);
  assert.equal(refused.stdout, '');
});

rmSync(certificates, { recursive: true });
done();
