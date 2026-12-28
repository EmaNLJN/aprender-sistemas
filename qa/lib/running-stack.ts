import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', '..');

export function compose(args: string[], input?: string): string {
  return execFileSync('docker', ['compose', ...args], {
    cwd: root,
    encoding: 'utf8',
    input,
    maxBuffer: 256 * 1024 * 1024,
  });
}

function publishedAddress(): string {
  try {
    return compose(['port', 'taller', '8080']).trim();
  } catch {
    return '';
  }
}

export function stackAddress(check: string): string {
  if (process.env.TALLER_URL) return process.env.TALLER_URL.replace(/\/$/, '');
  const published = publishedAddress();
  if (published === '') {
    throw new Error(
      `${check}: cannot find the running taller service; start the stack with \`docker compose up -d --wait\` or set TALLER_URL`,
    );
  }
  return `http://${published}`;
}

export function queryDatabase(statement: string): string {
  return compose([
    'exec',
    '-T',
    'mysql',
    'sh',
    '-c',
    'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" taller -N -B -e "$1" 2>/dev/null',
    'sh',
    statement,
  ]).trim();
}

function countOf(table: string, condition: string): number {
  return Number(queryDatabase(`SELECT COUNT(*) FROM ${table} WHERE ${condition}`));
}

export function leftoverRows(tablesWithUserId: readonly string[], userIds: number[]): string[] {
  const ofTheUsers = `user_id IN (${userIds.length > 0 ? userIds.join(',') : '0'})`;
  const ofTheChecks = "email LIKE 'check-%@taller.invalid'";
  const counts = [
    ...tablesWithUserId.map((table) => ({ table, count: countOf(table, ofTheUsers) })),
    ...['users', 'invitations'].map((table) => ({ table, count: countOf(table, ofTheChecks) })),
  ];
  return counts.filter(({ count }) => count > 0).map(({ table, count }) => `${table}: ${count}`);
}

export function closeAccounts(clients: readonly { account: { close(): void } }[]): unknown {
  let failure: unknown;
  for (const { account } of clients) {
    try {
      account.close();
    } catch (error) {
      failure ??= error;
    }
  }
  return failure;
}
