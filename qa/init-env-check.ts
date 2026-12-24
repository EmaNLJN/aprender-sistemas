import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { scenarios } from './lib/content-fixtures.ts';
import { repoRoot } from './lib/sources.ts';

const { test, done } = scenarios('init-env');

const workspaces: string[] = [];
process.on('exit', () => {
  for (const workspace of workspaces) rmSync(workspace, { recursive: true, force: true });
});

interface Workspace {
  envFile: string;
  socket: string;
  run(socket?: string): { status: number | null; stderr: string };
}

function createWorkspace(): Workspace {
  const root = mkdtempSync(path.join(tmpdir(), 'taller-init-env-'));
  workspaces.push(root);
  const scripts = path.join(root, 'backend/api/scripts');
  mkdirSync(scripts, { recursive: true });
  copyFileSync(
    path.join(repoRoot, 'backend/api/scripts/init-env.sh'),
    path.join(scripts, 'init-env.sh'),
  );
  const socket = path.join(root, 'fake-docker.sock');
  writeFileSync(socket, '');
  return {
    envFile: path.join(root, '.env'),
    socket,
    run(socketPath = socket) {
      const result = spawnSync('sh', [path.join(scripts, 'init-env.sh')], {
        env: { ...process.env, DOCKER_SOCKET: socketPath },
        encoding: 'utf8',
      });
      return { status: result.status, stderr: result.stderr };
    },
  };
}

function valueOf(envFile: string, name: string): string | undefined {
  const line = readFileSync(envFile, 'utf8')
    .split('\n')
    .find((entry) => entry.startsWith(`${name}=`));
  return line?.slice(name.length + 1);
}

test('it adds a 64-hex executor token and the numeric group id of the socket file', () => {
  const workspace = createWorkspace();
  assert.equal(workspace.run().status, 0);
  assert.match(valueOf(workspace.envFile, 'EXECUTOR_TOKEN') ?? '', /^[0-9a-f]{64}$/);
  assert.equal(
    valueOf(workspace.envFile, 'EXECUTOR_DOCKER_GID'),
    String(statSync(workspace.socket).gid),
  );
});

test('only the owner can read the file', () => {
  const workspace = createWorkspace();
  assert.equal(workspace.run().status, 0);
  assert.equal(statSync(workspace.envFile).mode & 0o777, 0o600);
});

test('it keeps existing values on a second run', () => {
  const workspace = createWorkspace();
  writeFileSync(workspace.envFile, 'EXECUTOR_TOKEN=keep-me\nEXECUTOR_DOCKER_GID=4242\n');
  assert.equal(workspace.run().status, 0);
  assert.equal(valueOf(workspace.envFile, 'EXECUTOR_TOKEN'), 'keep-me');
  assert.equal(valueOf(workspace.envFile, 'EXECUTOR_DOCKER_GID'), '4242');
});

test('without a Docker socket it fails saying so and leaves no empty group id', () => {
  const workspace = createWorkspace();
  const missing = path.join(path.dirname(workspace.envFile), 'no-such.sock');
  const result = workspace.run(missing);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /socket de Docker/);
  assert.equal(valueOf(workspace.envFile, 'EXECUTOR_DOCKER_GID'), undefined);
});

test('it adds a 48-hex password for the mail database user and keeps it afterwards', () => {
  const workspace = createWorkspace();
  assert.equal(workspace.run().status, 0);
  const password = valueOf(workspace.envFile, 'MAIL_DB_PASSWORD') ?? '';
  assert.match(password, /^[0-9a-f]{48}$/);
  assert.equal(workspace.run().status, 0);
  assert.equal(valueOf(workspace.envFile, 'MAIL_DB_PASSWORD'), password);
});

test('an empty mail database password fails saying what to do', () => {
  const workspace = createWorkspace();
  writeFileSync(workspace.envFile, 'MAIL_DB_PASSWORD=\n');
  const result = workspace.run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /MAIL_DB_PASSWORD está vacía/);
});

const ROLE_PASSWORDS = [
  'APP_DB_PASSWORD',
  'RUNS_DB_PASSWORD',
  'MIGRATE_DB_PASSWORD',
  'BACKUP_DB_PASSWORD',
  'AUDIT_DB_PASSWORD',
  'MAIL_DB_PASSWORD',
];

test('it adds a different 48-hex password for each database role and keeps them', () => {
  const workspace = createWorkspace();
  assert.equal(workspace.run().status, 0);
  const passwords = ROLE_PASSWORDS.map((name) => valueOf(workspace.envFile, name) ?? '');
  for (const password of passwords) assert.match(password, /^[0-9a-f]{48}$/);
  assert.equal(new Set(passwords).size, ROLE_PASSWORDS.length);
  assert.equal(workspace.run().status, 0);
  assert.deepEqual(
    ROLE_PASSWORDS.map((name) => valueOf(workspace.envFile, name)),
    passwords,
  );
});

test('it no longer writes MYSQL_PASSWORD, and leaves the one of an older file alone', () => {
  const fresh = createWorkspace();
  assert.equal(fresh.run().status, 0);
  assert.equal(valueOf(fresh.envFile, 'MYSQL_PASSWORD'), undefined);
  const older = createWorkspace();
  writeFileSync(older.envFile, 'MYSQL_PASSWORD=from-before\n');
  assert.equal(older.run().status, 0);
  assert.equal(valueOf(older.envFile, 'MYSQL_PASSWORD'), 'from-before');
  assert.match(valueOf(older.envFile, 'APP_DB_PASSWORD') ?? '', /^[0-9a-f]{48}$/);
});

done();
