import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { scenarios } from './lib/content-fixtures.ts';
import { repoRoot } from './lib/sources.ts';

const { test, done } = scenarios('apply-grants');

const MAIL_PASSWORD = '0123456789abcdef0123456789abcdef0123456789abcdef';
const ROOT_PASSWORD = 'root-de-ejemplo';
const SCRIPT = path.join(repoRoot, 'docker/mysql/apply-grants.sh');
const GRANTS = path.join(repoRoot, 'docker/mysql/db-grants.sql');

const workspaces: string[] = [];
process.on('exit', () => {
  for (const workspace of workspaces) rmSync(workspace, { recursive: true, force: true });
});

// A fake client that keeps what it was given, including the option file before the script removes it.
const FAKE_MYSQL = `#!/bin/sh
printf '%s\\n' "$@" > "$RECORD/arguments"
cat > "$RECORD/input"
file=\${1#--defaults-extra-file=}
cp -p "$file" "$RECORD/options"
ls -l "$file" | cut -c1-10 > "$RECORD/mode"
`;

// Keeps the arguments of every text tool the script runs, then runs the real one: arguments show in ps.
function spyOn(root: string, tool: string): void {
  writeFileSync(
    path.join(root, tool),
    `#!/bin/sh\nprintf '%s\\n' "$@" >> "$RECORD/tool-arguments"\nPATH=\${PATH#*:} exec ${tool} "$@"\n`,
  );
  chmodSync(path.join(root, tool), 0o755);
}

interface Call {
  status: number | null;
  stderr: string;
  arguments: string[];
  input: string;
  options: string;
  mode: string;
  toolArguments: string;
}

function workspace(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'taller-grants-'));
  workspaces.push(root);
  writeFileSync(path.join(root, 'mysql'), FAKE_MYSQL);
  chmodSync(path.join(root, 'mysql'), 0o755);
  spyOn(root, 'sed');
  spyOn(root, 'awk');
  return root;
}

function call(
  args: string[],
  environment: Record<string, string | undefined> = {},
  script = SCRIPT,
): Call {
  const root = workspace();
  const result = spawnSync('sh', [script, ...args], {
    env: {
      PATH: `${root}:${process.env.PATH ?? ''}`,
      RECORD: root,
      DB_GRANTS_SQL: GRANTS,
      MYSQL_ROOT_PASSWORD: ROOT_PASSWORD,
      MAIL_DB_PASSWORD: MAIL_PASSWORD,
      ...environment,
    },
    encoding: 'utf8',
  });
  const recorded = (name: string) =>
    existsSync(path.join(root, name)) ? readFileSync(path.join(root, name), 'utf8') : '';
  return {
    status: result.status,
    stderr: result.stderr,
    arguments: recorded('arguments').split('\n').filter(Boolean),
    input: recorded('input'),
    options: recorded('options'),
    mode: recorded('mode').trim(),
    toolArguments: recorded('tool-arguments'),
  };
}

function optionFileOf(recorded: Call): string {
  return recorded.arguments[0]?.replace('--defaults-extra-file=', '') ?? '';
}

test('it sends the SQL on standard input, outside the binlog and with a bounded lock wait', () => {
  const recorded = call(['--phase', 'users', '--host', 'mysql']);
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.deepEqual(recorded.input.split('\n').slice(0, 2), [
    'SET SESSION sql_log_bin = 0;',
    'SET SESSION lock_wait_timeout = 5;',
  ]);
});

test('no password reaches the arguments, and root only through a private file that is removed', () => {
  const recorded = call(['--phase', 'users', '--host', 'mysql']);
  assert.ok(!recorded.input.includes('@@'));
  assert.ok(recorded.input.includes(`IDENTIFIED BY '${MAIL_PASSWORD}'`));
  assert.deepEqual(recorded.arguments.slice(1), ['-uroot', '-h', 'mysql', '--batch']);
  assert.match(recorded.arguments[0] ?? '', /^--defaults-extra-file=.+/);
  assert.ok(!recorded.arguments.join(' ').includes(MAIL_PASSWORD));
  assert.ok(!recorded.arguments.join(' ').includes(ROOT_PASSWORD));
  assert.ok(!recorded.input.includes(ROOT_PASSWORD));
  assert.equal(recorded.options, `[client]\npassword=${ROOT_PASSWORD}\n`);
  assert.equal(recorded.mode, '-rw-------');
  assert.ok(!existsSync(optionFileOf(recorded)));
});

test('the mail password is not an argument of any tool the script runs', () => {
  const recorded = call([]);
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.ok(recorded.toolArguments.length > 0);
  assert.ok(!recorded.toolArguments.includes(MAIL_PASSWORD));
});

test('without the SQL file it fails without calling mysql', () => {
  const recorded = call([], { DB_GRANTS_SQL: '/nonexistent/db-grants.sql' });
  assert.equal(recorded.status, 66);
  assert.match(recorded.stderr, /no se puede leer \/nonexistent\/db-grants\.sql/);
  assert.equal(recorded.input, '');
});

test('each phase sends only its own statements and all sends both', () => {
  const users = call(['--phase', 'users']).input;
  const tables = call(['--phase', 'tables']).input;
  const all = call([]).input;
  const account = [
    "CREATE USER IF NOT EXISTS 'taller_mail'@'%'",
    "ALTER USER 'taller_mail'@'%'",
    "ON performance_schema.events_transactions_current TO 'taller'@'%'",
  ];
  for (const statement of account) {
    assert.ok(users.includes(statement), statement);
    assert.ok(all.includes(statement), statement);
    assert.ok(!tables.includes(statement), statement);
  }
  assert.ok(!users.includes('`taller`.`mail_jobs`'));
  assert.ok(tables.includes('`taller`.`mail_jobs`'));
  assert.ok(all.includes('`taller`.`mail_jobs`'));
});

test('without a host it uses the socket', () => {
  assert.deepEqual(call(['--phase', 'users']).arguments.slice(1), ['-uroot', '--batch']);
});

test('it rejects a bad password, phase or argument with 64 and says why in Spanish', () => {
  const rejected: [string[], Record<string, string>, RegExp][] = [
    [[], { MAIL_DB_PASSWORD: 'corta12345' }, /MAIL_DB_PASSWORD falta o no tiene de 24 a 128/],
    [[], { MAIL_DB_PASSWORD: `${MAIL_PASSWORD}'` }, /MAIL_DB_PASSWORD falta/],
    [[], { MAIL_DB_PASSWORD: '' }, /MAIL_DB_PASSWORD falta/],
    [['--phase', 'otra'], {}, /fase inválida: otra/],
    [['--x'], {}, /^uso: apply-grants\.sh/],
    [[], { MYSQL_ROOT_PASSWORD: 'con"comillas' }, /MYSQL_ROOT_PASSWORD tiene caracteres/],
  ];
  for (const [args, environment, message] of rejected) {
    const recorded = call(args, environment);
    assert.equal(recorded.status, 64, `${args.join(' ')} ${JSON.stringify(environment)}`);
    assert.match(recorded.stderr, message);
    assert.equal(recorded.input, '');
  }
});

test('without a root password it fails without calling mysql', () => {
  const recorded = call([], { MYSQL_ROOT_PASSWORD: undefined });
  assert.notEqual(recorded.status, 0);
  assert.equal(recorded.input, '');
});

test('the init of a new volume runs the users phase even without the executable bit', () => {
  const root = workspace();
  const copy = path.join(root, 'apply-grants.sh');
  copyFileSync(SCRIPT, copy);
  chmodSync(copy, 0o644);
  const init = path.join(root, '10-db-grants.sh');
  const source = readFileSync(path.join(repoRoot, 'docker/mysql/10-db-grants.sh'), 'utf8');
  writeFileSync(init, source.replace('/usr/local/bin/apply-grants.sh', copy));
  const recorded = call([], {}, init);
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.ok(recorded.input.includes("CREATE USER IF NOT EXISTS 'taller_mail'@'%'"));
  assert.ok(!recorded.input.includes('`taller`.`mail_jobs`'));
});

done();
