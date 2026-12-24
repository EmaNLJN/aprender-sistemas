/*
 * The privileges matrix against a real MySQL (FR-033): qa/fixtures/mysql-roles.json, typed from
 * specs/008-c4-exposicion/data-model.md §3, is what each account can do, and nothing else.
 * Every probe is a statement without effects, run with the password of the role from .env.
 *
 * It runs against the `mysql` service of the current Compose project, or against the container named in
 * GRANTS_CHECK_CONTAINER. TALLER_ENV_FILE replaces .env.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from './lib/sources.ts';

interface Role {
  schema?: string[];
  tables?: Record<string, string[]>;
  columns?: Record<string, Record<string, string[]>>;
}

interface Matrix {
  database: string;
  roles: Record<string, Role>;
  global: Record<string, string[]>;
  tablesWithoutAccess: string[];
}

interface Probe {
  statement: string;
  allowed: boolean;
}

interface Session {
  output: string[];
  errors: Map<number, { code: number; message: string }>;
}

const matrix = JSON.parse(
  readFileSync(path.join(repoRoot, 'qa/fixtures/mysql-roles.json'), 'utf8'),
) as Matrix;
const { database } = matrix;
// 1044: database denied; 1142: table denied; 1143: column denied.
const DENIED = [1044, 1142, 1143];
const END = 'end-of-probes';
const failures: string[] = [];

function readEnvFile(): Map<string, string> {
  const file = process.env.TALLER_ENV_FILE ?? path.join(repoRoot, '.env');
  const values = new Map<string, string>();
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) values.set(match[1] ?? '', (match[2] ?? '').replace(/^(["'])(.*)\1$/, '$2'));
  }
  return values;
}

const environment = readEnvFile();

function passwordOf(user: string): string {
  const name =
    user === 'root'
      ? 'MYSQL_ROOT_PASSWORD'
      : `${user.replace('taller_', '').toUpperCase()}_DB_PASSWORD`;
  const password = environment.get(name);
  if (!password) throw new Error(`Falta ${name} en .env (sh backend/api/scripts/init-env.sh)`);
  return password;
}

// The password goes through the environment to an option file: it never is an argument.
const CLIENT = `umask 077; file=$(mktemp) || exit 1; trap 'rm -f "$file"' EXIT
printf '[client]\\npassword=%s\\n' "$ROLE_PASSWORD" > "$file"
mysql --defaults-extra-file="$file" -u"$1" -h 127.0.0.1 --batch --skip-column-names --force`;

/** One session per account: `--force` goes on after an error and reports the line of each one. */
function run(user: string, statements: string[]): Session {
  const container = process.env.GRANTS_CHECK_CONTAINER;
  const target = container ? ['exec', '-i'] : ['compose', 'exec', '-T'];
  const result = spawnSync(
    'docker',
    [...target, '-e', 'ROLE_PASSWORD', container ?? 'mysql', 'sh', '-c', CLIENT, 'sh', user],
    {
      cwd: repoRoot,
      env: { ...process.env, ROLE_PASSWORD: passwordOf(user) },
      input: [...statements, `SELECT '${END}';`, ''].join('\n'),
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  const output = result.stdout.split('\n').filter(Boolean);
  if (output.pop() !== END) {
    throw new Error(`No se pudo consultar MySQL como ${user}: ${result.stderr.trim()}`);
  }
  const errors: Session['errors'] = new Map();
  for (const match of result.stderr.matchAll(/^ERROR (\d+) \(\w+\) at line (\d+): (.*)$/gm)) {
    errors.set(Number(match[2]) - 1, { code: Number(match[1]), message: match[3] ?? '' });
  }
  return { output, errors };
}

function rows(statement: string): string[][] {
  const session = run('root', [statement]);
  const error = session.errors.get(0);
  if (error) throw new Error(`${statement}: ${error.message}`);
  return session.output.map((line) => line.split('\t'));
}

function readColumns(): Map<string, string[]> {
  const columns = new Map<string, string[]>();
  for (const [table = '', column = ''] of rows(
    `SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = '${database}' AND EXTRA NOT LIKE '%GENERATED ALWAYS%' AND EXTRA NOT LIKE '%STORED GENERATED%' AND EXTRA NOT LIKE '%VIRTUAL GENERATED%' ORDER BY TABLE_NAME, ORDINAL_POSITION;`,
  )) {
    columns.set(table, [...(columns.get(table) ?? []), column]);
  }
  return columns;
}

function tableProbes(role: Role, table: string, columns: string[]): Probe[] {
  const name = `\`${database}\`.\`${table}\``;
  const onTable = new Set([...(role.schema ?? []), ...(role.tables?.[table] ?? [])]);
  const onColumns = role.columns?.[table];
  const allows = (operation: string, column: string): boolean =>
    onTable.has(operation) || (onColumns?.[operation]?.includes(column) ?? false);
  const first = columns[0] ?? '';
  // With column privileges every column is probed, so that one too many shows.
  const probed = onColumns ? columns : [first];
  return [
    { statement: `SELECT * FROM ${name} LIMIT 0;`, allowed: onTable.has('SELECT') },
    { statement: `DELETE FROM ${name} WHERE 1 = 0;`, allowed: onTable.has('DELETE') },
    ...probed.flatMap((column) => [
      {
        statement: `SELECT \`${column}\` FROM ${name} LIMIT 0;`,
        allowed: allows('SELECT', column),
      },
      // Never `SET c = c`: reading `c` would ask for SELECT and hide a missing UPDATE privilege.
      {
        statement: `UPDATE ${name} SET \`${column}\` = NULL WHERE 1 = 0;`,
        allowed: allows('UPDATE', column),
      },
      {
        statement: `INSERT INTO ${name} (\`${column}\`) SELECT NULL FROM DUAL WHERE 1 = 0;`,
        allowed: allows('INSERT', column),
      },
    ]),
  ];
}

function checkProbes(user: string, role: Role, columns: Map<string, string[]>): number {
  const probes = [...columns].flatMap(([table, names]) => tableProbes(role, table, names));
  const session = run(
    user,
    probes.map((probe) => probe.statement),
  );
  probes.forEach(({ statement, allowed }, index) => {
    const error = session.errors.get(index);
    if (allowed && error) {
      failures.push(`${user} debería poder y no puede (${error.code}): ${statement}`);
    } else if (!allowed && !error) {
      failures.push(`${user} no debería poder y puede: ${statement}`);
    } else if (!allowed && error && !DENIED.includes(error.code)) {
      failures.push(`${user}: error inesperado ${error.code} en ${statement} (${error.message})`);
    }
  });
  return probes.length;
}

function checkForbidden(user: string, role: Role): number {
  const users = `\`${database}\`.\`users\``;
  const forbidden: [string, number[]][] = [
    [`GRANT SELECT ON ${users} TO CURRENT_USER();`, [...DENIED, 1227, 1410]],
    [`SELECT 1 INTO OUTFILE '/var/lib/mysql-files/grants-probe';`, [1045, 1227]],
    ['SELECT * FROM mysql.user LIMIT 0;', DENIED],
  ];
  if (!role.schema?.includes('CREATE')) {
    forbidden.push([`CREATE TABLE \`${database}\`.\`zz_grants_probe\` (id INT);`, DENIED]);
  }
  const session = run(
    user,
    forbidden.map(([statement]) => statement),
  );
  forbidden.forEach(([statement, codes], index) => {
    const error = session.errors.get(index);
    if (!error) failures.push(`${user} no debería poder y puede: ${statement}`);
    else if (!codes.includes(error.code)) {
      failures.push(`${user}: error inesperado ${error.code} en ${statement} (${error.message})`);
    }
  });
  return forbidden.length;
}

/** `scope privilege` or `scope privilege(column)`, one per privilege. */
function expectedGrants(user: string, role: Role): string[] {
  const grants = (matrix.global[user] ?? []).map((privilege) => `*.* ${privilege}`);
  grants.push(...(role.schema ?? []).map((privilege) => `${database}.* ${privilege}`));
  for (const [table, privileges] of Object.entries(role.tables ?? {})) {
    const scope = table.includes('.') ? table : `${database}.${table}`;
    grants.push(...privileges.map((privilege) => `${scope} ${privilege}`));
  }
  for (const [table, byOperation] of Object.entries(role.columns ?? {})) {
    for (const [operation, columns] of Object.entries(byOperation)) {
      grants.push(...columns.map((column) => `${database}.${table} ${operation}(${column})`));
    }
  }
  return grants.sort();
}

/** `SELECT, UPDATE (`a`, `b`)` on a scope, as `scope SELECT`, `scope UPDATE(a)` and `scope UPDATE(b)`. */
function splitPrivileges(scope: string, privileges: string): string[] {
  const found = privileges.matchAll(/([A-Z_][A-Z_ ]*[A-Z_])(?: \(([^)]*)\))?/g);
  return [...found].flatMap(([, privilege = '', columns]) => {
    if (privilege === 'USAGE') return [];
    if (!columns) return [`${scope} ${privilege}`];
    const names = columns.replaceAll('`', '').split(', ');
    return names.map((column) => `${scope} ${privilege}(${column})`);
  });
}

function actualGrants(user: string): string[] {
  const grants = rows(`SHOW GRANTS FOR '${user}'@'%';`).flatMap(([line = '']) => {
    const match = /^GRANT (.+) ON (\S+) TO \S+( WITH GRANT OPTION)?$/.exec(line);
    if (!match) return [line];
    const [, privileges = '', target = '', grantOption] = match;
    const scope = target.replaceAll('`', '');
    const split = splitPrivileges(scope, privileges);
    return grantOption ? [...split, `${scope} GRANT OPTION`] : split;
  });
  return grants.sort();
}

function checkGrants(user: string, role: Role): void {
  const expected = expectedGrants(user, role);
  const actual = actualGrants(user);
  for (const grant of expected.filter((entry) => !actual.includes(entry))) {
    failures.push(`${user}: falta el permiso ${grant}`);
  }
  for (const grant of actual.filter((entry) => !expected.includes(entry))) {
    failures.push(`${user}: sobra el permiso ${grant}`);
  }
}

function checkTablesAreListed(columns: Map<string, string[]>): void {
  const listed = new Set([
    ...matrix.tablesWithoutAccess,
    ...Object.values(matrix.roles).flatMap((role) => [
      ...Object.keys(role.tables ?? {}),
      ...Object.keys(role.columns ?? {}),
    ]),
  ]);
  for (const table of columns.keys()) {
    if (!listed.has(table)) failures.push(`la tabla ${table} no está en la matriz`);
  }
  for (const table of listed) {
    if (!table.includes('.') && !columns.has(table)) {
      failures.push(`la matriz nombra la tabla ${table}, que no existe`);
    }
  }
}

function checkSchemaAndAccounts(): void {
  for (const [kind, view, column] of [
    ['disparadores', 'TRIGGERS', 'TRIGGER_SCHEMA'],
    ['rutinas', 'ROUTINES', 'ROUTINE_SCHEMA'],
    ['eventos', 'EVENTS', 'EVENT_SCHEMA'],
    ['vistas', 'VIEWS', 'TABLE_SCHEMA'],
  ]) {
    // The backup leaves triggers and routines out without any warning: this is the only guard.
    const [[count] = []] = rows(
      `SELECT COUNT(*) FROM information_schema.${view} WHERE ${column} = '${database}';`,
    );
    if (count !== '0') failures.push(`${database} tiene ${kind}: ${count}`);
  }
  if (rows(`SELECT 1 FROM mysql.user WHERE user = 'taller';`).length > 0) {
    failures.push('el usuario taller sigue existiendo');
  }
  // Twice, so that the healthcheck that is connecting right now does not count.
  const sessions = `SELECT PROCESSLIST_ID, PROCESSLIST_USER FROM performance_schema.threads WHERE PROCESSLIST_USER IN ('root', 'taller') AND PROCESSLIST_ID <> CONNECTION_ID();`;
  const before = new Set(rows(sessions).map((row) => row.join(' ')));
  rows('SELECT SLEEP(1);');
  for (const session of rows(sessions).map((row) => row.join(' '))) {
    if (before.has(session))
      failures.push(`hay una sesión abierta que no es de un rol: ${session}`);
  }
}

const columns = readColumns();
let probes = 0;
for (const [user, role] of Object.entries(matrix.roles)) {
  probes += checkProbes(user, role, columns);
  probes += checkForbidden(user, role);
  checkGrants(user, role);
}
checkTablesAreListed(columns);
checkSchemaAndAccounts();

if (failures.length > 0) {
  console.error(failures.join('\n'));
  console.error(`\n${failures.length} fallas en la matriz de permisos.`);
  process.exit(1);
}
console.log(
  `api-grants PASS: ${Object.keys(matrix.roles).length} cuentas, ${columns.size} tablas y ${probes} sondas.`,
);
