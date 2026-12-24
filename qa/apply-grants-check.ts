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

const ROLES = ['APP', 'RUNS', 'MAIL', 'MIGRATE', 'BACKUP', 'AUDIT'];
// One distinct 48 character hexadecimal password per role, as `openssl rand -hex 24` makes them.
const PASSWORDS = Object.fromEntries(
  ROLES.map((role, index) => [`${role}_DB_PASSWORD`, `${index + 1}`.padEnd(48, 'abcdef')]),
);
const ACCOUNTS = ROLES.map((role) => `'taller_${role.toLowerCase()}'@'%'`);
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
      ...PASSWORDS,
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
  for (const [role, password] of ROLES.map((r) => [r, PASSWORDS[`${r}_DB_PASSWORD`] ?? ''])) {
    const account = `'taller_${role?.toLowerCase()}'@'%' IDENTIFIED BY '${password}';`;
    assert.ok(recorded.input.includes(`CREATE USER IF NOT EXISTS ${account}`), account);
    assert.ok(recorded.input.includes(`ALTER USER ${account}`), account);
  }
  assert.deepEqual(recorded.arguments.slice(1), ['-uroot', '-h', 'mysql', '--batch']);
  assert.match(recorded.arguments[0] ?? '', /^--defaults-extra-file=.+/);
  for (const password of Object.values(PASSWORDS)) {
    assert.ok(!recorded.arguments.join(' ').includes(password));
  }
  assert.ok(!recorded.arguments.join(' ').includes(ROOT_PASSWORD));
  assert.ok(!recorded.input.includes(ROOT_PASSWORD));
  assert.equal(recorded.options, `[client]\npassword=${ROOT_PASSWORD}\n`);
  assert.equal(recorded.mode, '-rw-------');
  assert.ok(!existsSync(optionFileOf(recorded)));
});

test('no role password is an argument of any tool the script runs', () => {
  const recorded = call([]);
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.ok(recorded.toolArguments.length > 0);
  for (const password of Object.values(PASSWORDS)) {
    assert.ok(!recorded.toolArguments.includes(password));
  }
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
  const baseLevel = [
    "GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES ON `taller`.* TO 'taller_migrate'@'%';",
    "GRANT SELECT ON performance_schema.events_transactions_current TO 'taller_migrate'@'%';",
    "GRANT FLUSH_TABLES, REPLICATION CLIENT ON *.* TO 'taller_backup'@'%';",
    "GRANT SELECT ON `taller`.* TO 'taller_backup'@'%';",
    ...ACCOUNTS.map((account) => `ALTER USER ${account}`),
  ];
  const tableLevel = [
    "GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`users` TO 'taller_app'@'%';",
    "GRANT SELECT, INSERT, UPDATE ON `taller`.`progress_heads` TO 'taller_runs'@'%';",
    "GRANT SELECT, INSERT, UPDATE, DELETE ON `taller`.`mail_jobs` TO 'taller_mail'@'%';",
    "GRANT SELECT (`id`, `token_hash`), UPDATE (`sent_at`, `send_failed_at`) ON `taller`.`invitations` TO 'taller_mail'@'%';",
    "GRANT SELECT ON `taller`.`content_imports` TO 'taller_audit'@'%';",
    "DROP USER ''taller''@''%''",
  ];
  for (const statement of baseLevel) {
    assert.ok(users.includes(statement), statement);
    assert.ok(all.includes(statement), statement);
    assert.ok(!tables.includes(statement), statement);
  }
  for (const statement of tableLevel) {
    assert.ok(!users.includes(statement), statement);
    assert.ok(all.includes(statement), statement);
    assert.ok(tables.includes(statement), statement);
  }
  assert.doesNotMatch(users, /ON `taller`\.`/);
});

test('the retired taller account is granted nothing: a new volume does not have it', () => {
  assert.doesNotMatch(call([]).input, /TO 'taller'@'%'/);
});

test('without a host it uses the socket', () => {
  assert.deepEqual(call(['--phase', 'users']).arguments.slice(1), ['-uroot', '--batch']);
});

test('it rejects a bad password, phase or argument with 64 and says why in Spanish', () => {
  const badPasswords = Object.entries(PASSWORDS).flatMap(([name, password]) =>
    ['', 'corta12345', `${password}'`].map((bad): [string[], Record<string, string>, RegExp] => [
      [],
      { [name]: bad },
      new RegExp(`^${name} falta o no tiene de 24 a 128 .*sh backend/api/scripts/init-env\\.sh`),
    ]),
  );
  const rejected: [string[], Record<string, string>, RegExp][] = [
    ...badPasswords,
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
