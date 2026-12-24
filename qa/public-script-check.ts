import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { scenarios } from './lib/content-fixtures.ts';
import { repoRoot } from './lib/sources.ts';

const { test, done } = scenarios('public-script');

const workspaces: string[] = [];
process.on('exit', () => {
  for (const workspace of workspaces) rmSync(workspace, { recursive: true, force: true });
});

const HOUR = 3600;
const DAY = 24 * HOUR;

const SECRETS = {
  APP_KEY: 'base64:secret-app-key',
  MYSQL_ROOT_PASSWORD: 'secret-root-password',
  APP_DB_PASSWORD: 'secret-app-db-password',
  BACKUP_DB_PASSWORD: 'secret-backup-db-password',
  EXECUTOR_TOKEN: 'secret-executor-token',
  BACKUP_S3_ACCESS_KEY_ID: 'secret-access-key-id',
  BACKUP_S3_SECRET_ACCESS_KEY: 'secret-access/key+=',
  BACKUP_HEARTBEAT_URL: 'https://heartbeat.example.invalid/secret-heartbeat-token',
};

const SETTINGS = {
  TALLER_DOMAIN: 'taller.example.test',
  ACME_CONTACT: 'ops@example.test',
  ACME_ACCEPT_TOS: 'yes',
  BACKUP_AGE_RECIPIENTS: 'age1first,age1second',
  BACKUP_S3_ENDPOINT: 'https://s3.example.invalid',
  BACKUP_S3_REGION: 'test-region',
  BACKUP_S3_BUCKET: 'test-bucket',
};

// Each stand-in logs its call. The files of the workspace decide what it answers.
const FAKE_DOCKER = `#!/bin/sh
printf 'docker %s\\n' "$*" >> "$FAKE/calls"
env > "$FAKE/env.$(grep -c '^docker ' "$FAKE/calls")"
case "$*" in
  'compose exec -T mysql '*) [ -f "$FAKE/tables" ] || exit 1; cat "$FAKE/tables" ;;
  'compose exec -T taller wget '*) [ -f "$FAKE/taller-healthy" ] || exit 1 ;;
  'compose exec -T backup backup.sh status') [ -f "$FAKE/backup-status" ] || exit 1; cat "$FAKE/backup-status" ;;
  *' backup deploy-begin') [ ! -f "$FAKE/begin-exit" ] || exit "$(cat "$FAKE/begin-exit")" ;;
  *' backup once '*)
    [ ! -f "$FAKE/interrupt" ] || kill -INT "$PPID"
    [ ! -f "$FAKE/dump-exit" ] || exit "$(cat "$FAKE/dump-exit")"
    ;;
  *'restore-checks.log'*) cat >> "$FAKE/restore-checks.log" ;;
esac
`;

const FAKE_DEPLOY = `printf 'deploy.sh\\n' >> "$FAKE/calls"
[ ! -f "$FAKE/deploy-exit" ] || exit "$(cat "$FAKE/deploy-exit")"
`;

const FAKE_OPENSSL = `#!/bin/sh
printf 'openssl %s\\n' "$*" >> "$FAKE/calls"
case "$1" in
  s_client) [ -f "$FAKE/certificate" ] || exit 1; cat "$FAKE/certificate" ;;
  x509) grep . ;;
esac
`;

const FAKE_CURL = `#!/bin/sh
printf 'curl %s\\n' "$*" >> "$FAKE/calls"
[ -f "$FAKE/headers" ] || exit 7
cat "$FAKE/headers"
`;

interface Run {
  status: number | null;
  stdout: string;
  stderr: string;
}

interface Workspace {
  root: string;
  envFile: string;
  set(file: string, content: string): void;
  read(file: string): string;
  calls(): string[];
  environmentOf(call: string): Record<string, string>;
  run(args: string[], extraEnv?: Record<string, string>): Run;
}

function envText(values: Record<string, string>): string {
  return Object.entries(values)
    .map(([name, value]) => `${name}=${value}\n`)
    .join('');
}

function createWorkspace(values: Record<string, string> = {}): Workspace {
  const root = mkdtempSync(path.join(tmpdir(), 'taller-public-'));
  workspaces.push(root);
  const bin = path.join(root, 'bin');
  mkdirSync(bin);
  for (const [name, script] of Object.entries({
    docker: FAKE_DOCKER,
    openssl: FAKE_OPENSSL,
    curl: FAKE_CURL,
  })) {
    writeFileSync(path.join(bin, name), script);
    chmodSync(path.join(bin, name), 0o755);
  }
  const deploy = path.join(root, 'deploy.sh');
  writeFileSync(deploy, FAKE_DEPLOY);
  const envFile = path.join(root, 'public.env');
  writeFileSync(envFile, envText({ ...SECRETS, ...SETTINGS, ...values }));
  const calls = (): string[] => {
    const file = path.join(root, 'calls');
    return existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n') : [];
  };
  return {
    root,
    envFile,
    set: (file, content) => writeFileSync(path.join(root, file), content),
    read: (file) => readFileSync(path.join(root, file), 'utf8'),
    calls,
    environmentOf(call) {
      const index = calls()
        .filter((line) => line.startsWith('docker '))
        .indexOf(call);
      assert.ok(index >= 0, `${call} was not called: ${calls().join(' | ')}`);
      const lines = readFileSync(path.join(root, `env.${index + 1}`), 'utf8').split('\n');
      return Object.fromEntries(
        lines.map((line) => {
          const equals = line.indexOf('=');
          return [line.slice(0, equals), line.slice(equals + 1)];
        }),
      );
    },
    run(args, extraEnv = {}) {
      const result = spawnSync('sh', [path.join(repoRoot, 'docker/public.sh'), ...args], {
        env: {
          PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}`,
          FAKE: root,
          TALLER_ENV_FILE: envFile,
          TALLER_DEPLOY_SCRIPT: deploy,
          ...extraEnv,
        },
        encoding: 'utf8',
      });
      const output = result.stdout + result.stderr;
      for (const [name, secret] of Object.entries(SECRETS)) {
        assert.ok(!output.includes(secret), `${args.join(' ')} printed ${name}`);
      }
      return { status: result.status, stdout: result.stdout, stderr: result.stderr };
    },
  };
}

function assertRefused(workspace: Workspace, args: string[], message: RegExp): void {
  const result = workspace.run(args);
  assert.equal(result.status, 64, result.stderr);
  assert.match(result.stderr, message);
  assert.deepEqual(workspace.calls(), []);
}

for (const name of [
  'TALLER_DOMAIN',
  'ACME_CONTACT',
  'ACME_ACCEPT_TOS',
  'BACKUP_AGE_RECIPIENTS',
  'BACKUP_S3_ENDPOINT',
  'BACKUP_S3_REGION',
  'BACKUP_S3_BUCKET',
  'BACKUP_S3_ACCESS_KEY_ID',
  'BACKUP_S3_SECRET_ACCESS_KEY',
]) {
  test(`without ${name} it exits 64 naming it and runs nothing`, () => {
    for (const command of [['config'], ['up'], ['deploy']]) {
      const workspace = createWorkspace({ [name]: '' });
      assertRefused(workspace, command, new RegExp(name));
    }
  });
}

test('it rejects terms not accepted, a recipient that is no public key and a domain with a scheme', () => {
  assertRefused(createWorkspace({ ACME_ACCEPT_TOS: 'no' }), ['up'], /ACME_ACCEPT_TOS=yes/);
  const privateKey = createWorkspace({ BACKUP_AGE_RECIPIENTS: 'AGE-SECRET-KEY-1PRIVATE' });
  const result = privateKey.run(['up']);
  assert.equal(result.status, 64);
  assert.match(result.stderr, /BACKUP_AGE_RECIPIENTS/);
  assert.doesNotMatch(result.stderr, /PRIVATE/);
  assertRefused(createWorkspace({ BACKUP_AGE_RECIPIENTS: 'nada' }), ['up'], /age1/);
  assertRefused(
    createWorkspace({ TALLER_DOMAIN: 'https://taller.example.test' }),
    ['up'],
    /TALLER_DOMAIN/,
  );
  assertRefused(createWorkspace({ ACME_CONTACT: 'nobody' }), ['up'], /ACME_CONTACT/);
});

test('it rejects a contact that could inject an Nginx directive', () => {
  for (const contact of ['ops', 'ops@example.test;', 'ops{}@example.test', 'o ps@example.test']) {
    const result = createWorkspace({ ACME_CONTACT: `'${contact}'` }).run(['config']);
    assert.equal(result.status, 64, contact);
    assert.match(result.stderr, /ACME_CONTACT tiene que ser un email/);
  }
});

test('it rejects an optional value that would only fail inside a container', () => {
  for (const [name, value] of [
    ['BACKUP_TIME', '6:00'],
    ['BACKUP_SPOOL_MAX_MIB', '2G'],
    ['HSTS_MAX_AGE', 'one-day'],
    ['ACME_CHALLENGE', 'dns-01'],
    ['ACME_DIRECTORY_URL', 'http://acme.example.test/directory'],
  ]) {
    assertRefused(createWorkspace({ [name]: value }), ['up'], new RegExp(name));
  }
  assert.equal(createWorkspace({ BACKUP_TIME: '06:30' }).run(['up']).status, 0);
});

test('the env file wins over what the terminal exports, and no profile of it gets in', () => {
  const workspace = createWorkspace({ HSTS_MAX_AGE: '86400', COMPOSE_PROFILES: 'dev,test' });
  const result = workspace.run(['up'], {
    HSTS_MAX_AGE: '300',
    APP_KEY: 'from-the-terminal',
    REGISTRATION_OPEN: 'true',
    PUBLIC_HTTP_BIND: '127.0.0.1',
  });
  assert.equal(result.status, 0, result.stderr);
  const environment = workspace.environmentOf('docker compose up -d --wait');
  assert.equal(environment.HSTS_MAX_AGE, undefined);
  assert.equal(environment.APP_KEY, undefined);
  // Not in the env file: Compose has a default for them, and the terminal would replace it unseen.
  assert.equal(environment.REGISTRATION_OPEN, undefined);
  assert.equal(environment.PUBLIC_HTTP_BIND, undefined);
  assert.equal(environment.COMPOSE_PROFILES, '');
});

test('it runs from any directory, also with CDPATH exported', () => {
  const workspace = createWorkspace();
  mkdirSync(path.join(workspace.root, 'docker'), { recursive: true });
  const result = spawnSync('sh', ['docker/public.sh', 'config'], {
    cwd: repoRoot,
    env: {
      PATH: `${path.join(workspace.root, 'bin')}${path.delimiter}${process.env.PATH ?? ''}`,
      FAKE: workspace.root,
      TALLER_ENV_FILE: workspace.envFile,
      CDPATH: workspace.root,
    },
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(workspace.environmentOf('docker compose config --quiet').PWD, repoRoot);
});

test('an unknown command, a surplus argument or a missing env file exit 64', () => {
  assertRefused(createWorkspace(), ['destroy'], /uso:/);
  assertRefused(createWorkspace(), [], /uso:/);
  assertRefused(createWorkspace(), ['down', '-v'], /uso:/);
  const workspace = createWorkspace();
  rmSync(workspace.envFile);
  assertRefused(workspace, ['up'], /public\.env/);
});

test('config fixes the project, the files and the public cookies over what the terminal exports', () => {
  const workspace = createWorkspace();
  const result = workspace.run(['config'], {
    COMPOSE_PROJECT_NAME: 'something-else',
    COMPOSE_FILE: 'other.yaml',
    COMPOSE_PROFILES: 'ops',
    TALLER_DOMAIN: 'other.example.test',
  });
  assert.equal(result.status, 0, result.stderr);
  const environment = workspace.environmentOf('docker compose config');
  const expected = {
    COMPOSE_PROJECT_NAME: 'taller-publico',
    COMPOSE_FILE: 'compose.yaml:docker/compose.public.yaml',
    COMPOSE_ENV_FILES: workspace.envFile,
    TALLER_APP_URL: 'https://taller.example.test',
    TALLER_SESSION_COOKIE: '__Host-taller-session',
    TALLER_SESSION_SECURE: 'true',
    TALLER_DEVICE_COOKIE: '__Host-taller-device',
    TALLER_DEVICE_SECURE: 'true',
  };
  for (const [name, value] of Object.entries(expected))
    assert.equal(environment[name], value, name);
  assert.equal(environment.TALLER_DOMAIN, undefined);
  assert.equal(environment.COMPOSE_PROFILES, '');
});

test('config validates with the real values and prints the model with every secret masked', () => {
  const workspace = createWorkspace();
  assert.equal(workspace.run(['config']).status, 0);
  assert.equal(workspace.environmentOf('docker compose config --quiet').APP_DB_PASSWORD, undefined);
  const shown = workspace.environmentOf('docker compose config');
  for (const name of Object.keys(SECRETS)) assert.equal(shown[name], '[oculto]', name);
});

test('every secret that the Compose files interpolate is in the mask of config', () => {
  const sources = ['docker/compose.yaml', 'docker/compose.public.yaml']
    .map((file) => readFileSync(path.join(repoRoot, file), 'utf8'))
    .join('\n');
  const interpolated = new Set(
    [...sources.matchAll(/\$\{(\w*(?:PASSWORD|SECRET|TOKEN|KEY|HEARTBEAT)\w*)/g)].map(
      ([, name]) => name,
    ),
  );
  const workspace = createWorkspace();
  assert.equal(workspace.run(['config']).status, 0);
  const shown = workspace.environmentOf('docker compose config');
  for (const name of interpolated) assert.equal(shown[name], '[oculto]', name);
});

test('it reads an env file as Compose does: quotes, export, comments and the last definition', () => {
  const workspace = createWorkspace();
  writeFileSync(
    workspace.envFile,
    [
      ...Object.entries({ ...SECRETS, ...SETTINGS }).map(([name, value]) => `${name}=${value}`),
      'TALLER_DOMAIN=first.example.test',
      'export TALLER_DOMAIN = "quoted.example.test" # the domain',
      "ACME_CONTACT='ops@example.test'",
      'ACME_ACCEPT_TOS=yes # accepted\r',
      'BACKUP_S3_SECRET_ACCESS_KEY="a secret = with # and spaces"',
      '',
    ].join('\n'),
  );
  const result = workspace.run(['config']);
  assert.equal(result.status, 0, result.stderr);
  const environment = workspace.environmentOf('docker compose config');
  assert.equal(environment.TALLER_APP_URL, 'https://quoted.example.test');
});

test('up validates and waits for the stack', () => {
  const workspace = createWorkspace();
  assert.equal(workspace.run(['up']).status, 0);
  assert.deepEqual(workspace.calls(), ['docker compose up -d --wait']);
});

test('down never removes volumes', () => {
  const workspace = createWorkspace();
  assert.equal(workspace.run(['down']).status, 0);
  assert.deepEqual(workspace.calls(), ['docker compose down']);
});

const BACKUP = 'docker compose run --rm --no-deps -T --entrypoint backup.sh backup';
const START_DATABASE = 'docker compose up -d --wait --no-recreate mysql';

function deployCalls(workspace: Workspace): string[] {
  return workspace
    .calls()
    .map((call) => (call.startsWith('docker compose exec -T mysql ') ? 'count tables' : call));
}

test('deploy dumps before it migrates, between the deployment marks', () => {
  const workspace = createWorkspace();
  workspace.set('tables', '52\n');
  const result = workspace.run(['deploy']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(deployCalls(workspace), [
    `${BACKUP} deploy-begin`,
    START_DATABASE,
    'count tables',
    `${BACKUP} once --reason pre-deploy`,
    'deploy.sh',
    'docker compose up -d --wait --no-deps backup',
    `${BACKUP} deploy-end`,
  ]);
  const query = workspace.calls()[2];
  assert.match(query, /information_schema\.tables/);
  assert.ok(!query.includes(SECRETS.MYSQL_ROOT_PASSWORD));
  assert.equal(
    workspace.environmentOf(`${BACKUP} deploy-begin`).COMPOSE_PROJECT_NAME,
    'taller-publico',
  );
});

test('the first deploy has nothing to back up, says so and deploys', () => {
  const workspace = createWorkspace();
  workspace.set('tables', '0\n');
  const result = workspace.run(['deploy']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Sin respaldo previo: .*no había nada que respaldar/);
  assert.ok(!workspace.calls().some((call) => call.includes('once --reason')));
  assert.ok(workspace.calls().includes('deploy.sh'));
});

test('without an answer about the tables it neither dumps nor deploys', () => {
  for (const answer of [undefined, '', 'ERROR 1045\n']) {
    const workspace = createWorkspace();
    if (answer !== undefined) workspace.set('tables', answer);
    assert.notEqual(workspace.run(['deploy']).status, 0);
    assert.ok(!workspace.calls().includes('deploy.sh'), String(answer));
    assert.equal(workspace.calls().at(-1), `${BACKUP} deploy-end`);
  }
});

test('a failed previous dump stops the deploy and removes the mark', () => {
  const workspace = createWorkspace();
  workspace.set('tables', '52\n');
  workspace.set('dump-exit', '2');
  const result = workspace.run(['deploy']);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /respaldo previo/);
  assert.ok(!workspace.calls().includes('deploy.sh'));
  assert.equal(workspace.calls().at(-1), `${BACKUP} deploy-end`);
});

test('a deploy that cannot take its mark does nothing else', () => {
  const workspace = createWorkspace();
  workspace.set('tables', '52\n');
  workspace.set('begin-exit', '3');
  assert.equal(workspace.run(['deploy']).status, 3);
  assert.deepEqual(workspace.calls(), [`${BACKUP} deploy-begin`, `${BACKUP} deploy-end`]);
});

test('Ctrl+C during the previous dump does not deploy and removes the mark', () => {
  const workspace = createWorkspace();
  workspace.set('tables', '52\n');
  workspace.set('interrupt', '');
  assert.equal(workspace.run(['deploy']).status, 130);
  assert.ok(!workspace.calls().includes('deploy.sh'));
  assert.equal(workspace.calls().at(-1), `${BACKUP} deploy-end`);
});

test('a failed deploy script keeps its status and removes the mark', () => {
  const workspace = createWorkspace();
  workspace.set('tables', '52\n');
  workspace.set('deploy-exit', '3');
  assert.equal(workspace.run(['deploy']).status, 3);
  assert.equal(workspace.calls().at(-1), `${BACKUP} deploy-end`);
});

test('backup, grants and logs run their one command', () => {
  for (const [args, command] of [
    [['backup'], `${BACKUP} once --reason manual`],
    [['grants'], 'docker compose --profile ops run --rm db-grants'],
    [['retry-certificate'], 'docker compose restart taller'],
    [['probe-destination'], `${BACKUP} probe-destination`],
    [
      ['artisan', 'taller:invite', 'ana@example.test', '--role=admin'],
      'docker compose exec -T php php artisan taller:invite ana@example.test --role=admin',
    ],
    [['logs'], 'docker compose logs --tail 200'],
    [['logs', 'php'], 'docker compose logs --tail 200 php'],
  ] as const) {
    const workspace = createWorkspace();
    assert.equal(workspace.run([...args]).status, 0);
    assert.deepEqual(workspace.calls(), [command]);
  }
});

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

test('artisan needs a command', () => {
  const workspace = createWorkspace();
  assert.equal(workspace.run(['artisan']).status, 64);
  assert.deepEqual(workspace.calls(), []);
});

test('restore-record appends one line with the date of today', () => {
  const workspace = createWorkspace();
  const before = today();
  const result = workspace.run(['restore-record', 'completa', '123', '41', 'ok']);
  assert.equal(result.status, 0, result.stderr);
  const lines = [before, today()].map((date) => `${date} completa 123 41 ok\n`);
  assert.ok(lines.includes(workspace.read('restore-checks.log')));
});

test('restore-record refuses an unknown part, a number that is not one and an unknown result', () => {
  for (const args of [
    ['parcial', '123', '41', 'ok'],
    ['completa', '1 2', '41', 'ok'],
    ['pitr', '123', '', 'ok'],
    ['pitr', '123', '41', 'bien'],
    ['pitr', '123', '41'],
  ]) {
    assertRefused(createWorkspace(), ['restore-record', ...args], /uso:/);
  }
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// The format of `openssl x509 -enddate`: "Dec  1 12:00:00 2026 GMT".
function certificateDate(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, ' ');
  const time = date.toISOString().slice(11, 19);
  return `${MONTHS[date.getUTCMonth()]} ${day} ${time} ${date.getUTCFullYear()} GMT`;
}

function fromNow(seconds: number): Date {
  return new Date(Date.now() + seconds * 1000);
}

function isoSeconds(date: Date): string {
  return `${date.toISOString().slice(0, 19)}Z`;
}

interface Health {
  certificateDays?: number;
  hsts?: number;
  backupHours?: number;
  restoreDays?: number;
  restoreResult?: string;
  failure?: string;
}

function healthyStack(health: Health = {}) {
  const {
    certificateDays = 51,
    hsts = 300,
    backupHours = 5,
    restoreDays = 10,
    restoreResult = 'ok',
    failure,
  } = health;
  const workspace = createWorkspace();
  const expires = fromNow(certificateDays * DAY + HOUR);
  const backupAt = isoSeconds(fromNow(-backupHours * HOUR - 60));
  const restoreDate = fromNow(-restoreDays * DAY)
    .toISOString()
    .slice(0, 10);
  workspace.set(
    'certificate',
    `notAfter=${certificateDate(expires)}\nissuer=C = US, O = Let's Encrypt, CN = E7\n`,
  );
  workspace.set('headers', `HTTP/1.1 200 OK\r\nStrict-Transport-Security: max-age=${hsts}\r\n\r\n`);
  const success = {
    at: backupAt,
    reason: 'nightly',
    object: 'taller/2026-12/taller.tar.age',
    bytes: 22_020_096,
    seconds: 14,
    manifestSha256: 'abc',
  };
  workspace.set(
    'backup-status',
    [
      `success ${JSON.stringify(success)}`,
      `restore ${restoreDate} completa 22020096 41 ${restoreResult}`,
      ...(failure ? [`failure ${failure}`] : []),
      '',
    ].join('\n'),
  );
  return { workspace, expires: expires.toISOString().slice(0, 10), backupAt, restoreDate };
}

test('status reports a healthy stack and exits 0', () => {
  const { workspace, expires, backupAt, restoreDate } = healthyStack();
  const result = workspace.run(['status']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(
    result.stdout,
    [
      `Certificado: vence el ${expires} (51 días). Emisor: Let's Encrypt. Desafío: http-01.`,
      'HSTS: max-age=300 (escalón 1 de 4).',
      `Último respaldo: hace 5 h (${backupAt}, 21 MiB, 14 s, nocturno).`,
      `Última restauración probada: ${restoreDate} (completa, 41 s, ok).`,
      'Latido: configurado.',
      'Fallos: ninguno.',
      '',
    ].join('\n'),
  );
  assert.ok(
    workspace
      .calls()
      .includes('openssl s_client -connect 127.0.0.1:443 -servername taller.example.test'),
  );
  assert.ok(
    workspace
      .calls()
      .some((call) => /--noproxy .*--resolve taller\.example\.test:443:127\.0\.0\.1/.test(call)),
  );
});

test('status exits 1 when something needs attention', () => {
  const failure = JSON.stringify({
    at: '2026-12-20T03:00:00Z',
    reason: 'nightly',
    stage: 'subida',
    message: 'no se pudo subir, se reintenta',
  });
  for (const [health, line] of [
    [{ certificateDays: 10 }, /\(10 días\)/],
    [{ certificateDays: -3 }, /Certificado: vence el/],
    [{ backupHours: 37 }, /hace 37 h/],
    [{ restoreDays: 41 }, /Última restauración probada/],
    [{ restoreResult: 'fallo' }, /, fallo\)\./],
    [{ failure }, /Fallos: 2026-12-20T03:00:00Z, etapa subida: no se pudo subir, se reintenta\./],
  ] as const) {
    const result = healthyStack(health).workspace.run(['status']);
    assert.equal(result.status, 1, `${JSON.stringify(health)}: ${result.stdout}${result.stderr}`);
    assert.match(result.stdout, line);
  }
});

test('status names each step of the HSTS ramp', () => {
  for (const [hsts, step] of [
    [86_400, 'escalón 2 de 4'],
    [604_800, 'escalón 3 de 4'],
    [31_536_000, 'escalón 4 de 4'],
    [77, 'fuera de la rampa'],
  ] as const) {
    const result = healthyStack({ hsts }).workspace.run(['status']);
    assert.match(result.stdout, new RegExp(`max-age=${hsts} \\(${step}\\)`));
  }
});

test('status with no backup and no restoration yet asks for attention', () => {
  const { workspace } = healthyStack();
  workspace.set('backup-status', '');
  const result = workspace.run(['status']);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Último respaldo: ninguno\./);
  assert.match(result.stdout, /Última restauración probada: ninguna\./);
});

// After a rejected order the ACME module waits up to a day (research.md, V1): only a restart asks again.
test('status says that there is no certificate yet, and how to ask for it again', () => {
  const { workspace } = healthyStack();
  rmSync(path.join(workspace.root, 'certificate'));
  rmSync(path.join(workspace.root, 'headers'));
  workspace.set('taller-healthy', '');
  const result = workspace.run(['status']);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  const [certificate, next] = result.stdout.split('\n');
  assert.equal(
    certificate,
    'Certificado: todavía no hay. Comprobá que el DNS de taller.example.test apunte a esta conexión y corré: sh docker/public.sh retry-certificate',
  );
  assert.match(next, /^Último respaldo: /);
});

test('status exits 2 when the stack does not answer', () => {
  const down = createWorkspace();
  assert.equal(down.run(['status']).status, 2);
  for (const file of ['certificate', 'headers', 'backup-status']) {
    const { workspace } = healthyStack();
    rmSync(path.join(workspace.root, file));
    const result = workspace.run(['status']);
    assert.equal(result.status, 2, `${file}: ${result.stdout}`);
    assert.match(result.stdout, /no se pudo consultar/);
  }
});

done();
