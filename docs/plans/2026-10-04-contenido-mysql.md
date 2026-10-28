# C2 — Contenido en MySQL: plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: usá superpowers:subagent-driven-development
> (recomendado) o superpowers:executing-plans para implementar este plan tarea por tarea. Los
> pasos usan casillas (`- [ ]`) para el seguimiento.

**Objetivo:** el contenido que genera A1 entra a tablas MySQL con
`php artisan content:import`. El import es idempotente y nunca borra. `GET /api/content`
devuelve ese contenido con ETag, byte a byte el `build/curriculum.json` del mismo árbol, así que
el oráculo `dump-globals` no cambia.

**Arquitectura:**

- **Generador:** `tools/content/` sigue siendo el único que lee YAML y el único lugar de los
  hashes (ADR 0004). Además de `build/curriculum.json`, `build-curriculum.ts` escribe
  `build/curriculum.meta.json`, con el sha256 del documento y los tres hashes de cada ejercicio.
- **Imagen:** `api/Dockerfile` suma la etapa `curriculum`, con Node 24 y el contexto con nombre
  `repo` (la raíz del repo). Esa etapa corre el generador, y `runtime` y `dev` copian los dos
  archivos a `resources/content/`.
- **Import:** `content:import` lee esos archivos y valida la forma y las referencias. Después, en
  una transacción:
  - hace upsert por clave natural en las tablas de contenido;
  - retira lo que ya no está;
  - verifica que las filas activas coincidan con el documento;
  - guarda el documento en `content_imports`.

  `migrate` lo corre después de `migrate --force`.
- **API:** `GET /api/content` devuelve el documento del último import con
  `ETag: "<sha256>"`, y responde 304 ante `If-None-Match`, aunque llegue débil.

**Tecnologías:** Laravel 13 (Artisan `Isolatable`, `upsert` del query builder con alias de fila),
PHP 8.5, MySQL 9.7, Pest 5.3 (`DatabaseTruncation`), Node 24 (`node:crypto`), Docker BuildKit
(`additional_contexts`) y Compose.

**Spec:** [ADR 0004](../adr/0004-backend-laravel-mysql-contenido-y-progreso.md), sección 2
«Contenido» (tablas, importación, entrega y criterio de aceptación) y sección 5 «Pruebas». Hoja de
ruta: [2026-10-04-backend-hoja-de-ruta.md](2026-10-04-backend-hoja-de-ruta.md). Estacionado de
C1 (PR #4): cerrar el reenvío DNS de `php` antes de C3.

## Desviaciones del ADR 0004

El usuario aprobó el ADR 0004. Este plan se aparta de él en dos puntos; la tarea 8 los registra
como enmienda:

1. **La API sirve el documento importado; no reconstruye la respuesta desde las tablas.**
   - El oráculo depende del orden de las claves. `canonical()` de `tools/content/dump-globals.ts`
     sólo hace un ida y vuelta por JSON, sin ordenar, y el sha256 cubre esa salida.
   - El orden de cada catálogo es una regla del generador (`EXERCISE_KEY_ORDER`, distinto en
     `lab`, `quests` y `cores`). Reconstruir la respuesta en PHP repetiría esa regla.
   - Las tablas son el índice relacional: claves foráneas del progreso en D1, conteos y
     consultas. El import verifica que sus filas activas coincidan con el documento (tarea 6).
2. **Los textos, el `starter` y la `solution` van en `payload`,** el registro entero como texto
   JSON (`LONGTEXT`), y no en columnas propias.
   - Una columna `JSON` de MySQL reordena las claves del objeto.
   - Las columnas propias siguen el criterio de modelado del ADR (lo que el progreso referencia,
     se cuenta o necesita una clave foránea), más `title` para los listados.
   - `JSON_EXTRACT` igual consulta el texto.

Ajustes menores:

- **Pasos de taller por posición:** el contenido no les da ID. Los IDs estables de etapa llegan
  con el cliente v2 de D1, así que `workshop_steps` usa la clave `(workshop_id, position)`.
- **Commit de Git sólo si se pasa:** el contexto de Docker no trae `.git`. `content_imports` lo
  registra sólo si la imagen se construye con `CONTENT_SOURCE_COMMIT`; si no, queda `null`.

Calcular los hashes en TypeScript **no** es una desviación: el ADR dice que se calculan «en ese
único lugar», los checks TypeScript.

## Restricciones globales

- **Versiones:** las de C1 (PHP 8.5.11, Laravel 13, MySQL 9.7 LTS, Composer 2.10, Pest 5.3 y
  Node 24). No se agregan dependencias de Composer ni de npm.
- **El contenido no cambia:**
  - `node tools/content/dump-globals.ts . | sha256sum` da
    `cd1f9e6240e291ecdcfbd9bb6c5d652d196663790c1a78bef06600d777b85745` antes y después de cada
    tarea;
  - `build/curriculum.json` sigue siendo
    `ef8f57154734653554d40a43934c97f34ed550aad54867e31b197365355803d4`;
  - `content/` y los `qa/*-validation.json` no se tocan.
- **Hashes** (ADR 0004 §2, «Hashes»): se calculan sólo en `tools/content/meta.ts`, sobre JSON
  canónico. El JSON canónico tiene las claves ordenadas en todos los niveles (orden de
  `Array.prototype.sort`), no lleva espacios y usa `JSON.stringify` para los escalares. El hash
  es sha256 en hexadecimal minúscula, sobre los bytes UTF-8.
  - `contentHash`: el ejercicio entero.
  - `gradingHash`: `{ tests: [{ id, expression }], prediction: { options, answer } }`.
  - `starterHash`: el `starter`.
  - `documentHash`: los bytes de `build/curriculum.json` tal como se escribieron.

  PHP nunca recalcula los hashes de ejercicio: los guarda.
- **MySQL:**
  - Los IDs y los hashes usan `->charset('ascii')->collation('ascii_bin')`, y los textos, la
    colación de la conexión.
  - Los registros van en `longText`, nunca en `json()`.
  - Toda tabla de contenido tiene `status` `enum('active','deprecated')` y `retired_at`.
  - `content:import` nunca hace `DELETE` ni `TRUNCATE`.
- **Upserts:** con `DB::table()->upsert()` y `'use_upsert_alias' => true`. Así compilan
  `INSERT … AS laravel_upsert_alias`, sin el `VALUES()` deprecado. Nunca con Eloquent
  `Model::upsert`.
- **Autenticación:** hasta C3, `GET /api/content` responde sin sesión. El puerto sólo escucha en
  `127.0.0.1` (C1), y C3 pone la ruta detrás de la autenticación.
- **Descargas:**
  - La primera construcción de la imagen de PHP con la etapa `curriculum` (tarea 3) corre
    `npm ci`. Debería reusar la capa del build del front, porque las instrucciones son las
    mismas, pero no se pudo probar sin red. Antes de esa construcción, **el agente principal pide
    permiso al usuario** para una posible descarga de unos 40 MB.
  - Todo `docker run` o prueba con imágenes va con `--pull never`.
- **Stack de este plan:**
  - Corré C2 en su worktree (superpowers:using-git-worktrees). Su `.env` tiene
    `COMPOSE_PROJECT_NAME=taller-c2`, `TALLER_PORT=8092` y los secretos de
    `sh api/scripts/init-env.sh`.
  - Nunca toques el proyecto `taller-rust-go` del usuario: ni sus contenedores, ni el volumen
    `taller-rust-go_mysql-data`, ni el puerto 8080.
  - `docker compose config` va sólo con `--quiet`, porque sin él imprime los secretos.
  - Todo `down -v` lleva `-p` explícito.
  - En `node_modules` del worktree: `npm ci --prefer-offline`.
- **Estilo:**
  - Comentarios en español y nombres en inglés.
  - PHP con Pint: `npm run api:format:check`; si marca algo, se corrige a mano según su diff.
  - TypeScript y YAML con Prettier: `npm run format:check`.
  - `npm test` no depende de Docker. Los checks contra el stack vivo
    (`qa/api-content-check.ts`) quedan fuera de `qa/run-checks.ts`.
- **Fuera de alcance:**
  - autenticación (C3);
  - el front leyendo la API y la compuerta de arranque (A2 y A3);
  - tablas de progreso e IDs estables de pasos (D1);
  - búsqueda de texto.

## Foco de revisión

Cada línea es una entrada que un uso real va a encontrar. Su prueba vive en la tarea dueña del
código.

1. **gzip debilita el ETag.**
   - Con `Accept-Encoding: gzip`, Nginx comprime el JSON y convierte `"hash"` en `W/"hash"`.
   - El navegador reenvía `If-None-Match: W/"hash"`, y la respuesta tiene que ser 304.
   - Symfony 8.1.8 compara en forma débil (`Response::isNotModified`, verificado).
   - Pruebas: tarea 7, con Pest (ETag fuerte y débil) y con el script de humo, que reenvía el
     ETag tal como llegó, con gzip y sin gzip.
2. **El cuerpo de 1,3 MB pasa por un Nginx con disco de sólo lectura.**
   - Los buffers de FastCGI desbordan a `fastcgi_temp_path`, que en `nginx.conf` es
     `/tmp/fastcgi_temp` (tmpfs, verificado).
   - Pruebas: tarea 7, con el script de humo (el sha256 del cuerpo completo es el ETag), y
     tarea 8, con `api:content:check` (el cuerpo es `build/curriculum.json`).
3. **Retirar un ejercicio que todavía se usa** (un mundo, el Atlas, un taller): el import falla
   con un mensaje que nombra la referencia y no escribe nada. Pruebas: tareas 5 y 6.
4. **Meta viejo o mezclado:** `curriculum.json` regenerado sin su meta, o al revés. El import lo
   rechaza con «regenerá…» y no escribe nada. Pruebas: tareas 5 y 6.
5. **`migrate` repite el import en cada `up`:** con el mismo documento no escribe nada, no suma
   una fila a `content_imports` y sale con 0. Pruebas: tarea 6 y segundo arranque de la tarea 8.

## Mapa de archivos

| Archivo | Responsabilidad |
|---|---|
| `compose.yaml` | `dns` de `taller` (1); contexto `repo` y `CONTENT_SOURCE_COMMIT` (3); `migrate` importa (8) |
| `api/scripts/smoke.sh` | Chequeos de DNS (1) y de `/api/content` (7) |
| `tools/content/meta.ts` | JSON canónico, sha256 y hashes de ejercicio (2) |
| `tools/content/build-curriculum.ts` | Escribe también `build/curriculum.meta.json` (2) |
| `qa/curriculum-meta-check.ts` | El meta corresponde al documento generado (2) |
| `api/Dockerfile` | Etapa `curriculum` y copia a `resources/content/` (3) |
| `api/config/content.php` | Ruta de los archivos (3) |
| `api/database/migrations/2026_10_04_100000_create_content_tables.php` | Esquema de contenido (4) |
| `api/app/Content/ContentTables.php` | Tablas y claves naturales, en orden de dependencias (4) |
| `api/app/Content/InvalidContent.php`, `Field.php` | Errores con archivo y campo; lecturas tipadas (5) |
| `api/app/Content/ContentSource.php` | Lee y verifica los dos archivos (5) |
| `api/app/Content/ContentRows.php` | Filas de cada tabla y validación de referencias (5) |
| `api/app/Content/ContentDiff.php`, `ContentConsistency.php`, `ImportResult.php`, `ContentImporter.php` | Diferencias, verificación, resultado y transacción del import (6) |
| `api/app/Console/Commands/ImportContent.php` | `content:import {--dry-run}`, `Isolatable` (6) |
| `api/app/Http/Controllers/ContentController.php` | `GET /api/content` (7) |
| `qa/api-content-check.ts` | Criterio de aceptación contra el stack vivo (8) |

---

### Tarea 1: Nginx sin reenvío DNS, y el estado de A1

Nginx resuelve `php` en cada pedido con el DNS embebido de Docker
(`resolver 127.0.0.11` en `nginx.conf`). Si `php` está caído, ese DNS reenvía la consulta hacia
afuera. Se probó en este host, con Docker 29.8.2:

| `dns` del contenedor | `ExtServers` en `/etc/resolv.conf` | Una consulta desconocida |
|---|---|---|
| Por omisión | `[host(127.0.0.53)]`: el resolver del host | Se reenvía a ese resolver |
| `127.0.0.1` | `[127.0.0.1]`, sin `host(…)`: el loopback del propio contenedor | Falla al instante |
| `192.0.2.1` | `[192.0.2.1]` | Falla a los 4 s |

**Archivos:**

- Modificar: `compose.yaml` (servicio `taller`)
- Modificar: `api/scripts/smoke.sh`
- Modificar: `docs/plans/2026-10-04-backend-hoja-de-ruta.md` (sección «Estado»)

**Interfaces:**

- Produce: el chequeo de DNS del script de humo, que sigue vigente en las tareas siguientes.

- [ ] **Paso 1: Prueba que falla**

En `api/scripts/smoke.sh`, antes de `exit "$fail"`, agregá:

```sh
# Nginx resuelve `php` en cada pedido con el DNS embebido de Docker. Ese DNS reenvía hacia
# afuera los nombres que no conoce (php caído): con dns 127.0.0.1 en compose.yaml, el reenvío va
# al loopback del propio contenedor, donde nadie escucha, y falla al instante.
check "$(docker compose exec -T taller grep -c '^# ExtServers: \[127\.0\.0\.1\]$' /etc/resolv.conf)" 1 \
  "el DNS de Nginx no reenvía nombres desconocidos fuera del contenedor"
```

Levantá el stack del worktree y corré el script de humo:

```bash
docker compose up --build -d --wait
npm run api:smoke; echo "exit=$?"
```

Esperado: 9 `ok` y `FALLO el DNS de Nginx no reenvía…: esperaba «1» y llegó «0»`, con `exit=1`.
Copiá las líneas en el informe.

- [ ] **Paso 2: El arreglo**

En `compose.yaml`, en el servicio `taller`, debajo de `networks: [edge, web]`, agregá:

```yaml
    # Nginx resuelve `php` en cada pedido con el DNS embebido de Docker (resolver 127.0.0.11 en
    # nginx.conf). Si php no existe (caído), ese DNS reenvía la consulta a los servidores del
    # contenedor: sin esta línea serían los del host, y un resolver que respondiera por `php`
    # recibiría los pedidos de /api/ con sus cookies. 127.0.0.1 es el loopback del propio
    # contenedor: nadie escucha y la consulta falla al instante. Docker sólo pasa por el host los
    # loopback que hereda de su resolv.conf, y los marca host(…).
    dns: ['127.0.0.1']
```

- [ ] **Paso 3: Verificar**

```bash
docker compose up -d --wait
npm run api:smoke; echo "exit=$?"
docker compose stop php
curl -s -o /dev/null -w '%{http_code} %{time_total}\n' "http://127.0.0.1:8092/api/up"
docker compose start php && docker compose up -d --wait
curl -s -o /dev/null -w '%{http_code}\n' "http://127.0.0.1:8092/api/up"
```

Esperado:

- el script de humo, 10/10 con `exit=0`;
- con `php` detenido, `502` en menos de 1 s;
- con `php` de vuelta, `200`.

- [ ] **Paso 4: La hoja de ruta**

En `docs/plans/2026-10-04-backend-hoja-de-ruta.md`, en la tabla de subplanes, cambiá la celda
«Plan» de la fila de C2 («a escribir») por
`[2026-10-04-contenido-mysql.md](2026-10-04-contenido-mysql.md)`. En «Estado», agregá después de la
línea de C1:

```markdown
- **A1** (2026-10-04): en `master` (PR #5). El contenido vive en `content/` (YAML y código
  real) y `tools/content/` genera `build/curriculum.json`; el oráculo `dump-globals` y las
  auditorías 137/137 no cambiaron.
```

- [ ] **Paso 5: Commit**

```bash
npm run format:check && git diff --check
git add compose.yaml api/scripts/smoke.sh docs/plans/2026-10-04-backend-hoja-de-ruta.md
git commit -m "fix(compose): Nginx no reenvía hacia afuera el DNS de php; estado de A1"
```

---

### Tarea 2: hashes y `curriculum.meta.json`

**Archivos:**

- Crear: `tools/content/meta.ts`
- Modificar: `tools/content/build-curriculum.ts`
- Crear: `qa/curriculum-meta-check.ts`
- Modificar: `qa/run-checks.ts` (registrar el check nuevo)
- Modificar: `qa/content-tools-check.ts` (escenarios de `meta.ts` y del build inválido)
- Modificar: `qa/AGENTS.md` (filas de contenido y generador)

**Interfaces:**

- Produce `build/curriculum.meta.json`, que leen las tareas 3, 5 y 6:

  ```json
  {
    "documentHash": "<sha256 de build/curriculum.json>",
    "sourceCommit": null,
    "exercises": {
      "rust-01": { "contentHash": "<sha256>", "gradingHash": "<sha256>", "starterHash": "<sha256>" }
    }
  }
  ```

- Exports de `tools/content/meta.ts`:
  - `canonicalJson(value: unknown): string`;
  - `sha256Hex(text: string): string`;
  - `exerciseHashes(exercise: JsonRecord): ExerciseHashes`;
  - `sourceCommitFrom(env: Record<string, string | undefined>): string | null`;
  - `curriculumMeta(curriculum: Curriculum, document: string, sourceCommit: string | null): CurriculumMeta`.

- [ ] **Paso 1: Pruebas que fallan**

En `qa/content-tools-check.ts`, agregá a los imports:

```ts
import { canonicalJson, exerciseHashes, sha256Hex, sourceCommitFrom } from '../tools/content/meta.ts';
```

Agregá estos escenarios antes del de `build-curriculum`:

```ts
test('sha256Hex da el sha256 en hexadecimal de los bytes UTF-8', () => {
  // Vectores conocidos: «abc» (FIPS 180-2) y la cadena vacía.
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
});

test('canonicalJson ordena las claves en todos los niveles y no deja espacios', () => {
  assert.equal(
    canonicalJson({ b: 1, a: { d: [2, { z: true, y: 'ñ' }], c: null } }),
    '{"a":{"c":null,"d":[2,{"y":"ñ","z":true}]},"b":1}',
  );
});

test('exerciseHashes: la corrección mira pruebas y predicción; el inicio, sólo el starter', () => {
  const exercise = {
    id: 'rust-01',
    title: 'Sumar',
    starter: 'fn a() {}',
    tests: [{ id: 't1', label: 'Uno', expression: 'a() == 1', why: 'Porque sí.' }],
    prediction: { question: '¿Qué pasa?', options: ['x', 'y'], answer: 1, explanation: 'Así.' },
  };
  // Esperados escritos a mano con la regla del ADR 0004 sobre JSON canónico.
  const hashes = exerciseHashes(exercise);
  assert.equal(
    hashes.contentHash,
    sha256Hex(
      '{"id":"rust-01","prediction":{"answer":1,"explanation":"Así.","options":["x","y"],"question":"¿Qué pasa?"},"starter":"fn a() {}","tests":[{"expression":"a() == 1","id":"t1","label":"Uno","why":"Porque sí."}],"title":"Sumar"}',
    ),
  );
  assert.equal(
    hashes.gradingHash,
    sha256Hex('{"prediction":{"answer":1,"options":["x","y"]},"tests":[{"expression":"a() == 1","id":"t1"}]}'),
  );
  assert.equal(hashes.starterHash, sha256Hex('"fn a() {}"'));

  const retitled = { ...exercise, title: 'Otro', tests: [{ ...exercise.tests[0], label: 'Otra' }] };
  assert.equal(exerciseHashes(retitled).gradingHash, hashes.gradingHash);
  assert.notEqual(exerciseHashes(retitled).contentHash, hashes.contentHash);
  const regraded = { ...exercise, tests: [{ ...exercise.tests[0], expression: 'a() == 2' }] };
  assert.notEqual(exerciseHashes(regraded).gradingHash, hashes.gradingHash);
  const restarted = { ...exercise, starter: 'fn a() { todo!() }' };
  assert.notEqual(exerciseHashes(restarted).starterHash, hashes.starterHash);
  assert.equal(exerciseHashes(restarted).gradingHash, hashes.gradingHash);
  // El orden de las claves no cambia ningún hash.
  const { id, title, starter, tests, prediction } = exercise;
  assert.deepEqual(exerciseHashes({ prediction, tests, starter, title, id }), hashes);
});

test('sourceCommitFrom acepta el hash completo de un commit y nada más', () => {
  assert.equal(sourceCommitFrom({}), null);
  assert.equal(sourceCommitFrom({ CONTENT_SOURCE_COMMIT: '' }), null);
  const commit = 'f92410935f1f9a0c3c4d7f7e3d8c1b2a4e5f6a7b';
  assert.equal(sourceCommitFrom({ CONTENT_SOURCE_COMMIT: commit }), commit);
  throwsContent(
    () => sourceCommitFrom({ CONTENT_SOURCE_COMMIT: 'master' }),
    'CONTENT_SOURCE_COMMIT: se esperaba el hash completo de un commit (40 o 64 caracteres hexadecimales) y llegó «master»',
  );
});
```

En el escenario `build-curriculum: un content/ inválido da error legible y no escribe el JSON`:

- cambiá el título por `build-curriculum: un content/ inválido da error legible y no escribe el JSON ni su meta`;
- después de la última aserción, agregá:

  ```ts
  assert.equal(existsSync(join(root, 'build', 'curriculum.meta.json')), false);
  ```

Corré `node qa/content-tools-check.ts`. Esperado: falla al cargar, con
`Cannot find module …/tools/content/meta.ts`. Copiá la línea en el informe.

- [ ] **Paso 2: `tools/content/meta.ts`**

```ts
// Hashes del contenido (ADR 0004, «Hashes»): se calculan acá y en ningún otro lado, sobre JSON
// canónico (claves ordenadas en todos los niveles, sin espacios). content:import los guarda tal
// cual y nunca los recalcula.
import { createHash } from 'node:crypto';
import { ContentError } from './content-error.ts';
import type { Curriculum } from './load-curriculum.ts';
import type { JsonRecord } from './shape.ts';

export interface ExerciseHashes {
  contentHash: string;
  gradingHash: string;
  starterHash: string;
}

export interface CurriculumMeta {
  documentHash: string;
  sourceCommit: string | null;
  exercises: Record<string, ExerciseHashes>;
}

const COMMIT = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const entries = Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

// contentHash: todo el ejercicio. gradingHash: el id y la expresión de cada prueba, más las
// opciones y la respuesta de la predicción; un cambio de texto no obliga a volver a verificar.
// starterHash: el código inicial, para que D1 detecte un borrador hecho sobre un inicio viejo.
export function exerciseHashes(exercise: JsonRecord): ExerciseHashes {
  const tests = exercise.tests as JsonRecord[];
  const prediction = exercise.prediction as JsonRecord;
  return {
    contentHash: sha256Hex(canonicalJson(exercise)),
    gradingHash: sha256Hex(
      canonicalJson({
        tests: tests.map((test) => ({ id: test.id, expression: test.expression })),
        prediction: { options: prediction.options, answer: prediction.answer },
      }),
    ),
    starterHash: sha256Hex(canonicalJson(exercise.starter)),
  };
}

// El commit de Git del contenido, si quien construye lo pasa: la imagen de PHP lo recibe como
// build arg, porque el contexto de Docker no trae .git. Vacío o ausente: null.
export function sourceCommitFrom(env: Record<string, string | undefined>): string | null {
  const commit = env.CONTENT_SOURCE_COMMIT ?? '';
  if (commit === '') return null;
  if (!COMMIT.test(commit)) {
    throw new ContentError(
      `CONTENT_SOURCE_COMMIT: se esperaba el hash completo de un commit (40 o 64 caracteres hexadecimales) y llegó «${commit}»`,
    );
  }
  return commit;
}

export function curriculumMeta(
  curriculum: Curriculum,
  document: string,
  sourceCommit: string | null,
): CurriculumMeta {
  const catalogs = [
    ...Object.values(curriculum.lab),
    ...Object.values(curriculum.quests),
    ...Object.values(curriculum.cores),
  ];
  const exercises: Record<string, ExerciseHashes> = {};
  for (const exercise of catalogs.flat()) exercises[exercise.id as string] = exerciseHashes(exercise);
  return { documentHash: sha256Hex(document), sourceCommit, exercises };
}
```

- [ ] **Paso 3: `tools/content/build-curriculum.ts`**

Reemplazá el archivo completo por:

```ts
// Valida content/ y escribe build/curriculum.json, que importan los adaptadores legacy, y
// build/curriculum.meta.json, con su sha256 y los hashes de cada ejercicio (content:import).
// Lo corren `npm run typecheck` (y por eso build y test) y `npm run dev` antes de empezar.
// Uso: node tools/content/build-curriculum.ts [raíz]; sin argumento, la raíz del repositorio.
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ContentError } from './content-error.ts';
import { loadCurriculum } from './load-curriculum.ts';
import { curriculumMeta, sourceCommitFrom } from './meta.ts';

// Se escribe a un temporal y se renombra: dos procesos a la vez (dos auditorías, o una con
// `npm test`) nunca leen un archivo a medio escribir; rename reemplaza de forma atómica.
function writeAtomically(output: string, text: string): void {
  const temporary = `${output}.${process.pid}.tmp`;
  writeFileSync(temporary, text);
  renameSync(temporary, output);
}

const root = resolve(process.argv[2] ?? join(import.meta.dirname, '..', '..'));
try {
  const curriculum = loadCurriculum(root);
  const sourceCommit = sourceCommitFrom(process.env);
  const document = JSON.stringify(curriculum, null, 2) + '\n';
  mkdirSync(join(root, 'build'), { recursive: true });
  // El documento primero y su meta después: si el proceso muere en el medio, queda un meta
  // viejo que content:import rechaza por documentHash, nunca un par que parezca válido.
  writeAtomically(join(root, 'build', 'curriculum.json'), document);
  const meta = curriculumMeta(curriculum, document, sourceCommit);
  writeAtomically(join(root, 'build', 'curriculum.meta.json'), JSON.stringify(meta, null, 2) + '\n');
} catch (error) {
  if (!(error instanceof ContentError)) throw error;
  console.error(`content/ no es válido: ${error.message}`);
  process.exitCode = 1;
}
```

- [ ] **Paso 4: `qa/curriculum-meta-check.ts`**

```ts
// build/curriculum.meta.json corresponde al build/curriculum.json que generó el mismo
// `npm run curriculum` (pretypecheck): el sha256 del documento y un juego de hashes por cada
// ejercicio publicado, ni uno más ni uno menos. content:import rechaza un par que no coincida.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Meta {
  documentHash: string;
  sourceCommit: string | null;
  exercises: Record<string, Record<'contentHash' | 'gradingHash' | 'starterHash', string>>;
}

const build = join(import.meta.dirname, '..', 'build');
const document = readFileSync(join(build, 'curriculum.json'));
const meta = JSON.parse(readFileSync(join(build, 'curriculum.meta.json'), 'utf8')) as Meta;

assert.equal(
  meta.documentHash,
  createHash('sha256').update(document).digest('hex'),
  'documentHash es el sha256 de build/curriculum.json',
);
const curriculum = JSON.parse(document.toString('utf8')) as Record<
  string,
  Record<string, { id: string }[]>
>;
const ids = ['lab', 'quests', 'cores'].flatMap((catalog) =>
  Object.values(curriculum[catalog])
    .flat()
    .map((exercise) => exercise.id),
);
assert.deepEqual(Object.keys(meta.exercises).sort(), [...ids].sort(), 'un juego de hashes por ejercicio');
for (const [id, hashes] of Object.entries(meta.exercises)) {
  for (const key of ['contentHash', 'gradingHash', 'starterHash'] as const) {
    assert.match(hashes[key], /^[0-9a-f]{64}$/, `${id}.${key}`);
  }
}
console.log(`curriculum-meta-check: ${ids.length} ejercicios con sus hashes PASS.`);
```

En `qa/run-checks.ts`, agregá `'curriculum-meta-check.ts',` a la lista `checks`, después de
`'content-atlas-check.ts',`.

En `qa/AGENTS.md`:

- en la fila `| Contenido en \`content/\` |`, agregá `curriculum-meta-check` a la lista, después de
  `curriculum-ids-check`;
- en la fila `| Generador en \`tools/content/\` |`, cambiá «y el oráculo de la fila anterior» por
  «`node qa/curriculum-meta-check.ts` y el oráculo de la fila anterior».

- [ ] **Paso 5: Verificar**

```bash
node qa/content-tools-check.ts | tail -n 1
npm test 2>&1 | tail -n 1
node tools/content/dump-globals.ts . | sha256sum
sha256sum build/curriculum.json
npm run lint 2>&1 | grep -E 'problems' ; npm run format:check && git diff --check
```

Esperado:

- `20 content-tools scenarios PASS.`;
- `30 checks passed.`;
- el oráculo da `cd1f9e62…5745` y `build/curriculum.json`, `ef8f5715…803d4`;
- lint, 0 errores y no más de 35 avisos;
- Prettier y `diff --check`, limpios.

- [ ] **Paso 6: Commit**

```bash
git add tools/content/meta.ts tools/content/build-curriculum.ts qa/curriculum-meta-check.ts qa/run-checks.ts qa/content-tools-check.ts qa/AGENTS.md
git commit -m "feat(contenido): hashes del ADR 0004 y curriculum.meta.json junto al documento"
```

---

### Tarea 3: el contenido dentro de la imagen de PHP

**Antes de empezar, el agente principal pide permiso al usuario para la posible descarga** de
`npm ci` en la primera construcción (ver «Descargas» en las restricciones).

**Archivos:**

- Modificar: `api/Dockerfile` (etapa `curriculum`; copia en `runtime` y `dev`)
- Modificar: `compose.yaml` (`additional_contexts` y `args` en `x-laravel-runtime` y `test`)
- Crear: `api/config/content.php`
- Crear: `api/tests/Feature/ContentFilesTest.php`

**Interfaces:**

- Produce `config('content.path')`, que es `/var/www/html/resources/content` en las imágenes
  `runtime` y `dev`. Ahí están `curriculum.json` y `curriculum.meta.json`, byte a byte los que
  genera `npm run curriculum` en el host para el mismo árbol.

- [ ] **Paso 1: Prueba que falla**

Creá `api/tests/Feature/ContentFilesTest.php`:

```php
<?php

// La imagen trae los dos archivos que genera tools/content/, y el meta corresponde al documento:
// content:import nunca parte de un par de builds distintos.
it('trae curriculum.json y su meta en resources/content', function () {
    $path = config('content.path');

    expect($path)->toBe(resource_path('content'))
        ->and(is_file("{$path}/curriculum.json"))->toBeTrue()
        ->and(is_file("{$path}/curriculum.meta.json"))->toBeTrue();
});

it('el meta trae el sha256 del documento', function () {
    $path = config('content.path');
    $meta = json_decode(file_get_contents("{$path}/curriculum.meta.json"), true, flags: JSON_THROW_ON_ERROR);

    expect($meta['documentHash'])->toBe(hash_file('sha256', "{$path}/curriculum.json"));
});
```

Corré `npm run api:test -- --filter=ContentFiles`. Esperado: 2 failed, porque
`config('content.path')` es `null` y los archivos no existen. Copiá las líneas en el informe.

- [ ] **Paso 2: La configuración**

Creá `api/config/content.php`:

```php
<?php

// Dónde están los archivos que genera tools/content/ (ADR 0004): curriculum.json, el documento
// que sirve GET /api/content, y curriculum.meta.json, con su sha256 y los hashes de cada
// ejercicio. La imagen los copia a resources/content (etapa `curriculum` de api/Dockerfile).
return [
    'path' => env('CONTENT_PATH', resource_path('content')),
];
```

- [ ] **Paso 3: La etapa `curriculum`**

En `api/Dockerfile`:

- en el comentario del principio, cambiá «compose.yaml usa `runtime` para php y migrate, y `dev`
  para las pruebas.» por «compose.yaml usa `runtime` para php y migrate, y `dev` para las
  pruebas; `curriculum` genera el contenido que las dos copian.»;
- entre la etapa `dev-vendor` y la etapa `base`, agregá:

```dockerfile
# Contenido: build/curriculum.json y build/curriculum.meta.json, con el mismo generador que el
# front (ADR 0004: sólo TypeScript lee los YAML). `repo` es la raíz del repositorio
# (additional_contexts en compose.yaml), filtrada por su .dockerignore. Las cuatro primeras
# instrucciones repiten las del Dockerfile de la raíz para que BuildKit reuse la capa de
# `npm ci`: si cambian allá, cambialas acá.
FROM node:24-alpine@sha256:ebfe2f90462722a7a4de65e91990e97fe0d401c70e0e762c5b53302f905ec1c1 AS curriculum
WORKDIR /app
COPY --from=repo package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY --from=repo content content
COPY --from=repo tools/content tools/content
COPY --from=repo src/shared/config src/shared/config
# Después de npm ci: un commit distinto sólo repite el generador.
ARG CONTENT_SOURCE_COMMIT=""
RUN node tools/content/build-curriculum.ts
```

- en la etapa `runtime`, inmediatamente después de `COPY --from=vendor /app /var/www/html`,
  agregá:

```dockerfile
# El contenido que lee content:import (config/content.php). Es de root: PHP sólo lo lee.
COPY --from=curriculum /app/build/curriculum.json /app/build/curriculum.meta.json resources/content/
```

- en la etapa `dev`, inmediatamente después de `COPY --from=dev-vendor /app /var/www/html`,
  agregá la misma línea `COPY --from=curriculum …`, sin el comentario.

- [ ] **Paso 4: Compose**

En `compose.yaml`, en `x-laravel-runtime`, reemplazá el bloque `build:` por:

```yaml
  build:
    context: ./api
    target: runtime
    # `repo` es la raíz del repositorio, filtrada por su .dockerignore: la etapa `curriculum` de
    # api/Dockerfile corre ahí el generador de contenido (tools/content/).
    additional_contexts:
      repo: .
    # Para registrar el commit en content_imports: CONTENT_SOURCE_COMMIT=$(git rev-parse HEAD).
    args:
      CONTENT_SOURCE_COMMIT: '${CONTENT_SOURCE_COMMIT:-}'
```

En el servicio `test`, reemplazá su bloque `build:` por:

```yaml
    build:
      context: ./api
      target: dev
      additional_contexts:
        repo: .
```

- [ ] **Paso 5: Verificar**

```bash
npm run api:test 2>&1 | grep -E 'Tests:|FAIL'
docker compose build php 2>&1 | grep -E 'npm ci|curriculum'
docker compose run --rm --no-deps --entrypoint sha256sum php resources/content/curriculum.json resources/content/curriculum.meta.json
npm run curriculum && sha256sum build/curriculum.json build/curriculum.meta.json
npm run api:format:check && docker compose config --quiet && git diff --check
```

Esperado:

- Pest: 0 failed; las dos pruebas nuevas pasan.
- El build de `php`: copiá en el informe si el paso `RUN npm ci` salió `CACHED`.
- Los dos sha256 de la imagen son iguales a los del host. El de `curriculum.json` es
  `ef8f5715…803d4`, así que el generador es determinista en los dos entornos.
- Pint, `config --quiet` y `diff --check`, limpios.

- [ ] **Paso 6: Commit**

```bash
git add api/Dockerfile compose.yaml api/config/content.php api/tests/Feature/ContentFilesTest.php
git commit -m "feat(api): la imagen genera curriculum.json y su meta con el generador de tools/content"
```

---

### Tarea 4: las tablas de contenido

**Archivos:**

- Crear: `api/app/Content/ContentTables.php`
- Crear: `api/database/migrations/2026_10_04_100000_create_content_tables.php`
- Modificar: `api/config/database.php` (`use_upsert_alias`)
- Crear: `api/tests/Feature/ContentSchemaTest.php`

**Interfaces:**

- Produce `App\Content\ContentTables::KEYS` (`array<string, list<string>>`): tabla → columnas de
  su clave natural, en orden de dependencias. Lo usan las tareas 5 y 6.
- Las columnas de cada tabla están en la migración de abajo. Las filas que arma la tarea 5 usan
  exactamente esos nombres.

- [ ] **Paso 1: Pruebas que fallan**

Creá `api/tests/Feature/ContentSchemaTest.php`:

```php
<?php

use App\Content\ContentTables;
use Illuminate\Support\Facades\DB;

// Esquema de contenido del ADR 0004 (C2): IDs ascii_bin, registros como texto JSON con el orden
// del documento, retiro sin borrar y claves foráneas entre contenidos.
it('crea las tablas de contenido y content_imports', function () {
    $tables = collect(DB::select('select table_name as name from information_schema.tables where table_schema = database()'))
        ->pluck('name');

    expect($tables->intersect([...array_keys(ContentTables::KEYS), 'content_imports'])->count())
        ->toBe(count(ContentTables::KEYS) + 1);
});

it('guarda los IDs y los hashes en ascii_bin y los textos con la colación española', function () {
    $collation = fn (string $table, string $column): ?string => DB::selectOne(
        'select collation_name as collation_name from information_schema.columns where table_schema = database() and table_name = ? and column_name = ?',
        [$table, $column],
    )?->collation_name;

    expect($collation('exercises', 'id'))->toBe('ascii_bin')
        ->and($collation('exercises', 'content_hash'))->toBe('ascii_bin')
        ->and($collation('exercise_tests', 'test_key'))->toBe('ascii_bin')
        ->and($collation('topics', 'topic_key'))->toBe('ascii_bin')
        ->and($collation('world_exercises', 'exercise_id'))->toBe('ascii_bin')
        ->and($collation('exercises', 'title'))->toBe('utf8mb4_es_0900_ai_ci')
        ->and($collation('atlas_concepts', 'category'))->toBe('utf8mb4_es_0900_ai_ci');
});

it('guarda registros y documentos como texto: una columna json reordenaría las claves', function () {
    $columns = collect(DB::select(
        "select table_name as name, data_type as type from information_schema.columns where table_schema = database() and column_name in ('payload', 'document')",
    ));

    expect($columns->pluck('type')->unique()->values()->all())->toBe(['longtext'])
        ->and($columns->pluck('name')->sort()->values()->all())
        ->toBe(['atlas_concepts', 'content_imports', 'exercises', 'guide_resources', 'guide_steps', 'workshops', 'worlds']);
});

it('marca el retiro en cada tabla de contenido: activo por omisión y retired_at', function () {
    foreach (array_keys(ContentTables::KEYS) as $table) {
        $status = DB::selectOne(
            "select column_type as type, column_default as fallback from information_schema.columns where table_schema = database() and table_name = ? and column_name = 'status'",
            [$table],
        );
        $retired = DB::selectOne(
            "select is_nullable as nullable from information_schema.columns where table_schema = database() and table_name = ? and column_name = 'retired_at'",
            [$table],
        );

        expect($status?->type)->toBe("enum('active','deprecated')")
            ->and($status?->fallback)->toBe('active')
            ->and($retired?->nullable)->toBe('YES');
    }
});

it('ata las referencias entre contenidos con claves foráneas', function () {
    $references = collect(DB::select(
        'select distinct table_name as source, referenced_table_name as target from information_schema.key_column_usage where table_schema = database() and referenced_table_name is not null',
    ))->map(fn (object $row) => "{$row->source} → {$row->target}")->sort()->values()->all();

    expect($references)->toBe([
        'atlas_concepts → exercises',
        'exercise_tests → exercises',
        'exercises → topics',
        'workshop_exercises → exercises',
        'workshop_exercises → workshops',
        'workshop_objectives → workshops',
        'workshop_steps → workshops',
        'world_exercises → exercises',
        'world_exercises → worlds',
    ]);
});

it('compila los upserts con alias de fila, no con VALUES(), deprecado en MySQL', function () {
    $statements = [];
    DB::listen(function ($query) use (&$statements) {
        $statements[] = $query->sql;
    });

    DB::table('topics')->upsert(
        [['language' => 'rust', 'topic_key' => 'prueba', 'label' => 'Prueba', 'created_at' => now(), 'updated_at' => now()]],
        ['language', 'topic_key'],
        ['label', 'updated_at'],
    );

    expect(implode("\n", $statements))->toContain('as laravel_upsert_alias')->not->toContain('values(`');
});
```

Corré `npm run api:test -- --filter=ContentSchema`. Esperado: 6 failed. La clase
`App\Content\ContentTables` y las tablas todavía no existen. Copiá las líneas en el informe.

- [ ] **Paso 2: `api/app/Content/ContentTables.php`**

```php
<?php

namespace App\Content;

/**
 * Las tablas de contenido del ADR 0004 con su clave natural, en orden de dependencias: cada
 * clave foránea apunta a una tabla anterior. content:import las escribe en este orden.
 */
final class ContentTables
{
    public const KEYS = [
        'topics' => ['language', 'topic_key'],
        'exercises' => ['id'],
        'exercise_tests' => ['exercise_id', 'test_key'],
        'worlds' => ['id'],
        'world_exercises' => ['world_id', 'exercise_id'],
        'workshops' => ['id'],
        'workshop_objectives' => ['workshop_id', 'objective_key'],
        'workshop_steps' => ['workshop_id', 'position'],
        'workshop_exercises' => ['workshop_id', 'exercise_id', 'relation'],
        'atlas_concepts' => ['id'],
        'guide_resources' => ['id'],
        'guide_steps' => ['id'],
    ];
}
```

- [ ] **Paso 3: La migración**

Creá `api/database/migrations/2026_10_04_100000_create_content_tables.php`:

```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\ColumnDefinition;
use Illuminate\Support\Facades\Schema;

// Tablas de contenido del ADR 0004 (C2). Los IDs y los hashes van en ascii_bin; los textos, en
// la colación de la conexión (utf8mb4_es_0900_ai_ci). Cada registro entero va en `payload` como
// LONGTEXT y no como columna json: MySQL reordena las claves de un json, y el documento conserva
// las suyas. content:import nunca borra: lo que desaparece queda `deprecated`, con retired_at.
// Las claves naturales están en App\Content\ContentTables.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('topics', function (Blueprint $table) {
            $this->ascii($table, 'language', 8);
            $this->ascii($table, 'topic_key');
            $table->string('label');
            $this->lifecycle($table);
            $table->primary(['language', 'topic_key']);
        });

        Schema::create('exercises', function (Blueprint $table) {
            $this->ascii($table, 'id')->primary();
            $this->ascii($table, 'language', 8);
            $table->enum('catalog', ['lab', 'quests', 'cores']);
            $table->enum('domain', ['lowlevel', 'infra', 'play', 'pc'])->nullable();
            $table->unsignedSmallInteger('position');
            $this->ascii($table, 'topic_key');
            $table->unsignedSmallInteger('stage');
            $table->string('level', 16)->nullable();
            $table->string('title');
            $this->ascii($table, 'content_hash');
            $this->ascii($table, 'grading_hash');
            $this->ascii($table, 'starter_hash');
            $table->longText('payload');
            $this->lifecycle($table);
            $table->index(['catalog', 'language', 'domain', 'position']);
            $table->foreign(['language', 'topic_key'])->references(['language', 'topic_key'])->on('topics');
        });

        Schema::create('exercise_tests', function (Blueprint $table) {
            $this->ascii($table, 'exercise_id');
            $this->ascii($table, 'test_key', 32);
            $table->unsignedSmallInteger('position');
            $table->string('label');
            $table->text('expression');
            $this->lifecycle($table);
            $table->primary(['exercise_id', 'test_key']);
            $table->foreign('exercise_id')->references('id')->on('exercises');
        });

        Schema::create('worlds', function (Blueprint $table) {
            $this->ascii($table, 'id')->primary();
            $this->ascii($table, 'language', 8);
            $table->unsignedSmallInteger('position');
            $table->string('level', 16);
            $table->string('title');
            $table->longText('payload');
            $this->lifecycle($table);
        });

        Schema::create('world_exercises', function (Blueprint $table) {
            $this->ascii($table, 'world_id');
            $this->ascii($table, 'exercise_id');
            $table->enum('role', ['training', 'challenge', 'boss']);
            $table->unsignedSmallInteger('position');
            $this->lifecycle($table);
            $table->primary(['world_id', 'exercise_id']);
            $table->foreign('world_id')->references('id')->on('worlds');
            $table->foreign('exercise_id')->references('id')->on('exercises');
        });

        Schema::create('workshops', function (Blueprint $table) {
            $this->ascii($table, 'id')->primary();
            $table->enum('domain', ['lowlevel', 'infra', 'play', 'pc']);
            $table->unsignedSmallInteger('position');
            $table->string('level', 16);
            $table->string('title');
            $table->longText('payload');
            $this->lifecycle($table);
        });

        Schema::create('workshop_objectives', function (Blueprint $table) {
            $this->ascii($table, 'workshop_id');
            $this->ascii($table, 'objective_key');
            $table->unsignedSmallInteger('position');
            $table->string('label');
            $this->lifecycle($table);
            $table->primary(['workshop_id', 'objective_key']);
            $table->foreign('workshop_id')->references('id')->on('workshops');
        });

        // Por posición hasta que D1 les dé IDs estables (el contenido no los trae).
        Schema::create('workshop_steps', function (Blueprint $table) {
            $this->ascii($table, 'workshop_id');
            $table->unsignedSmallInteger('position');
            $table->string('title');
            $this->lifecycle($table);
            $table->primary(['workshop_id', 'position']);
            $table->foreign('workshop_id')->references('id')->on('workshops');
        });

        // `core`: los núcleos de `code` (uno por lenguaje); `related`: los relacionados.
        Schema::create('workshop_exercises', function (Blueprint $table) {
            $this->ascii($table, 'workshop_id');
            $this->ascii($table, 'exercise_id');
            $table->enum('relation', ['core', 'related']);
            $table->unsignedSmallInteger('position');
            $this->lifecycle($table);
            $table->primary(['workshop_id', 'exercise_id', 'relation']);
            $table->foreign('workshop_id')->references('id')->on('workshops');
            $table->foreign('exercise_id')->references('id')->on('exercises');
        });

        Schema::create('atlas_concepts', function (Blueprint $table) {
            $this->ascii($table, 'id')->primary();
            $this->ascii($table, 'language', 8);
            $table->unsignedSmallInteger('position');
            $table->string('level', 16);
            $table->string('category', 64);
            $table->string('title');
            $this->ascii($table, 'lab_exercise_id');
            $table->longText('payload');
            $this->lifecycle($table);
            $table->foreign('lab_exercise_id')->references('id')->on('exercises');
        });

        Schema::create('guide_resources', function (Blueprint $table) {
            $this->ascii($table, 'id')->primary();
            $table->unsignedSmallInteger('position');
            $table->string('title');
            $table->longText('payload');
            $this->lifecycle($table);
        });

        Schema::create('guide_steps', function (Blueprint $table) {
            $this->ascii($table, 'id')->primary();
            $this->ascii($table, 'language', 8);
            $this->ascii($table, 'module_key');
            $table->unsignedSmallInteger('module_position');
            $table->unsignedSmallInteger('position');
            $table->string('title');
            $table->longText('payload');
            $this->lifecycle($table);
        });

        // Sólo los imports exitosos. `document` es el curriculum.json tal cual: lo que sirve
        // GET /api/content (el último import).
        Schema::create('content_imports', function (Blueprint $table) {
            $table->id();
            $this->ascii($table, 'document_hash')->index();
            $this->ascii($table, 'source_commit')->nullable();
            $table->text('counts');
            $table->longText('document');
            $table->timestamp('created_at');
        });
    }

    public function down(): void
    {
        $tables = [
            'content_imports', 'guide_steps', 'guide_resources', 'atlas_concepts', 'workshop_exercises',
            'workshop_steps', 'workshop_objectives', 'workshops', 'world_exercises', 'worlds',
            'exercise_tests', 'exercises', 'topics',
        ];
        foreach ($tables as $table) {
            Schema::dropIfExists($table);
        }
    }

    /** Un ID o un hash: ASCII y comparación byte a byte (ADR 0004). */
    private function ascii(Blueprint $table, string $column, int $length = 64): ColumnDefinition
    {
        return $table->string($column, $length)->charset('ascii')->collation('ascii_bin');
    }

    /** Lo que desaparece del contenido queda `deprecated`, con retired_at; nunca se borra. */
    private function lifecycle(Blueprint $table): void
    {
        $table->enum('status', ['active', 'deprecated'])->default('active');
        $table->timestamp('retired_at')->nullable();
        $table->timestamps();
    }
};
```

- [ ] **Paso 4: El alias de los upserts**

En `api/config/database.php`, en la conexión `mysql`, después de `'engine' => null,`, agregá:

```php
            // upsert() con alias de fila (INSERT … AS laravel_upsert_alias): VALUES() dentro de
            // ON DUPLICATE KEY UPDATE está deprecado desde MySQL 8.0.20. content:import lo usa.
            'use_upsert_alias' => true,
```

- [ ] **Paso 5: Verificar**

```bash
npm run api:test 2>&1 | grep -E 'Tests:|FAIL'
npm run api:format:check && git diff --check
```

Esperado: 0 failed, con las 6 pruebas nuevas en verde. Pint, limpio.

- [ ] **Paso 6: Commit**

```bash
git add api/app/Content/ContentTables.php api/database/migrations/2026_10_04_100000_create_content_tables.php api/config/database.php api/tests/Feature/ContentSchemaTest.php
git commit -m "feat(api): tablas de contenido del ADR 0004 con IDs ascii_bin y retiro sin borrar"
```

---

### Tarea 5: leer y validar el contenido

Esta tarea no escribe en la base: arma las filas y valida las referencias que el import necesita.
No repite la validación completa de `tools/content/`, sólo cubre lo que se guarda en columnas y lo
que sostiene una clave foránea. Los errores nombran el archivo y el campo.

**Archivos:**

- Crear: `api/app/Content/InvalidContent.php`
- Crear: `api/app/Content/Field.php`
- Crear: `api/app/Content/ContentSource.php`
- Crear: `api/app/Content/ContentRows.php`
- Crear: `api/tests/Support/ContentFixture.php`
- Crear: `api/tests/Feature/ContentSourceTest.php`
- Crear: `api/tests/Feature/ContentRowsTest.php`

**Interfaces:**

- Consume: `ContentTables::KEYS` (tarea 4) y los archivos de `resource_path('content')` (tarea 3).
- Produce, para la tarea 6:
  - `InvalidContent::at(string $path, string $problem, string $file = 'curriculum.json'): InvalidContent`;
  - `ContentSource::fromDirectory(string $path): ContentSource`, con las propiedades públicas de
    sólo lectura `document` (los bytes), `decoded` (objeto), `documentHash`, `sourceCommit`
    (`?string`) y `exerciseHashes` (`array<string, array{contentHash, gradingHash, starterHash}>`);
  - `ContentRows::from(ContentSource $source): ContentRows`. Su método
    `tables(): array<string, list<array<string, int|string|null>>>` devuelve las filas por tabla,
    con las claves de `ContentTables::KEYS` y en el orden del documento;
  - `Tests\Support\ContentFixture`, con `fromBuild()`, `exercise($id)`,
    `withoutExercise($id)`, `unreferencedLabExercise($language)`, `write(staleMeta: false)`,
    `cleanup()` y las propiedades públicas `document` y `meta`.

- [ ] **Paso 1: El fixture de las pruebas**

Creá `api/tests/Support/ContentFixture.php`:

```php
<?php

namespace Tests\Support;

use Illuminate\Support\Facades\File;
use LogicException;

/**
 * Una copia editable del contenido de la imagen (resources/content) para probar content:import
 * con cambios. Se edita el documento decodificado y, al escribir, el meta se actualiza para el
 * documento nuevo, salvo que la prueba pida un meta viejo.
 */
final class ContentFixture
{
    /** @var list<string> */
    private static array $directories = [];

    /** @param array<string, mixed> $meta */
    private function __construct(public object $document, public array $meta) {}

    public static function fromBuild(): self
    {
        $path = resource_path('content');

        return new self(
            json_decode(file_get_contents("{$path}/curriculum.json"), flags: JSON_THROW_ON_ERROR),
            json_decode(file_get_contents("{$path}/curriculum.meta.json"), true, flags: JSON_THROW_ON_ERROR),
        );
    }

    /** El registro de un ejercicio, para editarlo en el lugar. */
    public function exercise(string $id): object
    {
        foreach (['lab', 'quests', 'cores'] as $catalog) {
            foreach ($this->document->{$catalog} as $list) {
                foreach ($list as $exercise) {
                    if ($exercise->id === $id) {
                        return $exercise;
                    }
                }
            }
        }
        throw new LogicException("{$id} no está en el contenido");
    }

    /** Saca un ejercicio de su catálogo y del meta. */
    public function withoutExercise(string $id): self
    {
        foreach (['lab', 'quests', 'cores'] as $catalog) {
            foreach ($this->document->{$catalog} as $group => $list) {
                $this->document->{$catalog}->{$group} = array_values(
                    array_filter($list, fn (object $exercise) => $exercise->id !== $id),
                );
            }
        }
        unset($this->meta['exercises'][$id]);

        return $this;
    }

    /** Un ejercicio del recorrido que nada referencia: se puede retirar sin romper referencias. */
    public function unreferencedLabExercise(string $language = 'rust'): string
    {
        $referenced = [];
        foreach ($this->document->campaign->{$language} as $world) {
            array_push($referenced, ...$world->trainingIds, ...$world->challengeIds);
        }
        foreach ($this->document->atlas->{$language} as $concept) {
            $referenced[] = $concept->labId;
        }
        foreach ($this->document->workshops as $workshops) {
            foreach ($workshops as $workshop) {
                array_push($referenced, ...$workshop->related->{$language});
            }
        }
        foreach ($this->document->lab->{$language} as $exercise) {
            if (! in_array($exercise->id, $referenced, true)) {
                return $exercise->id;
            }
        }
        throw new LogicException("todo el recorrido de {$language} está referenciado");
    }

    /** Escribe el par en una carpeta nueva y devuelve su ruta. Con $staleMeta, el meta queda viejo. */
    public function write(bool $staleMeta = false): string
    {
        $directory = sys_get_temp_dir().'/taller-content-'.bin2hex(random_bytes(6));
        File::ensureDirectoryExists($directory);
        self::$directories[] = $directory;
        $flags = JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR;
        $document = json_encode($this->document, $flags)."\n";
        $meta = $this->meta;
        if (! $staleMeta) {
            $meta['documentHash'] = hash('sha256', $document);
        }
        File::put("{$directory}/curriculum.json", $document);
        File::put("{$directory}/curriculum.meta.json", json_encode($meta, JSON_THROW_ON_ERROR));

        return $directory;
    }

    public static function cleanup(): void
    {
        foreach (self::$directories as $directory) {
            File::deleteDirectory($directory);
        }
        self::$directories = [];
    }
}
```

- [ ] **Paso 2: Pruebas que fallan**

Creá `api/tests/Feature/ContentSourceTest.php`:

```php
<?php

use App\Content\ContentSource;
use App\Content\InvalidContent;
use Illuminate\Support\Facades\File;
use Tests\Support\ContentFixture;

afterEach(fn () => ContentFixture::cleanup());

it('lee el documento tal cual, su sha256 y los hashes de cada ejercicio', function () {
    $path = resource_path('content');
    $document = json_decode(file_get_contents("{$path}/curriculum.json"));
    $exercises = 0;
    foreach (['lab', 'quests', 'cores'] as $catalog) {
        foreach ($document->{$catalog} as $list) {
            $exercises += count($list);
        }
    }

    $source = ContentSource::fromDirectory($path);

    expect($source->document)->toBe(file_get_contents("{$path}/curriculum.json"))
        ->and($source->documentHash)->toBe(hash_file('sha256', "{$path}/curriculum.json"))
        ->and($source->exerciseHashes)->toHaveCount($exercises);
});

it('rechaza un meta de otro build', function () {
    $directory = ContentFixture::fromBuild()->write(staleMeta: true);

    expect(fn () => ContentSource::fromDirectory($directory))
        ->toThrow(InvalidContent::class, 'curriculum.meta.json no corresponde a este curriculum.json');
});

it('nombra el archivo que falta', function () {
    $directory = ContentFixture::fromBuild()->write();
    File::delete("{$directory}/curriculum.meta.json");

    expect(fn () => ContentSource::fromDirectory($directory))
        ->toThrow(InvalidContent::class, "curriculum.meta.json: no existe en {$directory}");
});

it('nombra el archivo que no es JSON', function () {
    $directory = ContentFixture::fromBuild()->write();
    File::put("{$directory}/curriculum.json", '{"lab": ');

    expect(fn () => ContentSource::fromDirectory($directory))
        ->toThrow(InvalidContent::class, 'curriculum.json: no es JSON válido');
});

it('valida los hashes del meta con su campo', function () {
    $fixture = ContentFixture::fromBuild();
    $id = array_key_first($fixture->meta['exercises']);
    $fixture->meta['exercises'][$id]['gradingHash'] = 'no-es-un-hash';

    expect(fn () => ContentSource::fromDirectory($fixture->write()))
        ->toThrow(InvalidContent::class, "curriculum.meta.json: exercises.{$id}.gradingHash: se esperaba un sha256 en hexadecimal");
});

it('acepta sourceCommit nulo o un commit completo, y nada más', function () {
    $fixture = ContentFixture::fromBuild();
    $fixture->meta['sourceCommit'] = str_repeat('a', 40);
    expect(ContentSource::fromDirectory($fixture->write())->sourceCommit)->toBe(str_repeat('a', 40));

    $fixture->meta['sourceCommit'] = 'master';
    expect(fn () => ContentSource::fromDirectory($fixture->write()))
        ->toThrow(InvalidContent::class, 'curriculum.meta.json: sourceCommit: se esperaba null o el hash completo de un commit');
});
```

Creá `api/tests/Feature/ContentRowsTest.php`:

```php
<?php

use App\Content\ContentRows;
use App\Content\ContentSource;
use App\Content\InvalidContent;
use Tests\Support\ContentFixture;

afterEach(fn () => ContentFixture::cleanup());

/** @return array<string, list<array<string, int|string|null>>> */
function contentRowsOf(ContentFixture $fixture): array
{
    return ContentRows::from(ContentSource::fromDirectory($fixture->write()))->tables();
}

/** @return array<string, list<array<string, int|string|null>>> */
function contentRowsOfBuild(): array
{
    return ContentRows::from(ContentSource::fromDirectory(resource_path('content')))->tables();
}

it('arma una fila por ejercicio, con su posición y el registro entero en payload', function () {
    $exercise = ContentFixture::fromBuild()->document->lab->rust[3];
    $row = collect(contentRowsOfBuild()['exercises'])->firstWhere('id', $exercise->id);

    expect($row)->toMatchArray([
        'language' => 'rust', 'catalog' => 'lab', 'domain' => null, 'position' => 3,
        'stage' => $exercise->stage, 'title' => $exercise->title,
    ])
        ->and(array_keys(json_decode($row['payload'], true)))->toBe(array_keys((array) $exercise))
        ->and(json_decode($row['payload']))->toEqual($exercise);
});

it('da los roles del mundo: entrenamiento, desafíos y el jefe aparte', function () {
    $world = ContentFixture::fromBuild()->document->campaign->rust[0];
    $members = collect(contentRowsOfBuild()['world_exercises'])->where('world_id', $world->id);

    expect($members->where('role', 'training')->pluck('exercise_id')->values()->all())->toBe($world->trainingIds)
        ->and($members->where('role', 'boss')->pluck('exercise_id')->values()->all())->toBe([$world->bossId])
        ->and($members->where('role', 'challenge')->pluck('exercise_id')->values()->all())
        ->toBe(array_values(array_diff($world->challengeIds, [$world->bossId])));
});

it('vincula cada taller con sus núcleos por code y con sus relacionados', function () {
    $workshop = ContentFixture::fromBuild()->document->workshops->infra[0];
    $links = collect(contentRowsOfBuild()['workshop_exercises'])->where('workshop_id', $workshop->id);

    expect($links->where('relation', 'core')->pluck('exercise_id')->values()->all())
        ->toBe([$workshop->code->rust, $workshop->code->go])
        ->and($links->where('relation', 'related')->pluck('exercise_id')->values()->all())
        ->toBe([...$workshop->related->rust, ...$workshop->related->go]);
});

it('rechaza un tema con dos etiquetas en el mismo lenguaje', function () {
    $fixture = ContentFixture::fromBuild();
    [$first, $second] = $fixture->document->lab->rust;
    $second->topicId = $first->topicId;
    $second->topic = 'Otra etiqueta';

    expect(fn () => contentRowsOf($fixture))->toThrow(
        InvalidContent::class,
        "curriculum.json: lab.rust[1].topic: el tema {$first->topicId} de rust ya se llama «{$first->topic}» y acá dice «Otra etiqueta»",
    );
});

it('rechaza un ID de ejercicio repetido', function () {
    $fixture = ContentFixture::fromBuild();
    $id = $fixture->document->lab->rust[0]->id;
    $fixture->document->lab->go[0]->id = $id;

    expect(fn () => contentRowsOf($fixture))
        ->toThrow(InvalidContent::class, "curriculum.json: lab.go[0].id: «{$id}» se repite");
});

it('exige que el jefe sea uno de los desafíos del mundo', function () {
    $fixture = ContentFixture::fromBuild();
    $world = $fixture->document->campaign->go[0];
    $world->bossId = $world->trainingIds[0];

    expect(fn () => contentRowsOf($fixture))
        ->toThrow(InvalidContent::class, "curriculum.json: campaign.go[0].bossId: «{$world->bossId}» no está en challengeIds");
});

it('no deja retirar un ejercicio que un mundo todavía usa', function () {
    $fixture = ContentFixture::fromBuild();
    $used = $fixture->document->campaign->rust[0]->trainingIds[0];

    expect(fn () => contentRowsOf($fixture->withoutExercise($used)))
        ->toThrow(InvalidContent::class, "curriculum.json: campaign.rust[0].trainingIds[0]: «{$used}» no es un ejercicio de curriculum.json");
});

it('exige que el workshopId de un núcleo sea el taller que lo lista en code', function () {
    $fixture = ContentFixture::fromBuild();
    $position = collect($fixture->document->cores->infra)->search(fn (object $core) => isset($core->workshopId));
    $core = $fixture->document->cores->infra[$position];
    $other = $fixture->document->workshops->lowlevel[0]->id;
    $core->workshopId = $other;

    expect(fn () => contentRowsOf($fixture))->toThrow(
        InvalidContent::class,
        "curriculum.json: cores.infra[{$position}].workshopId: «{$other}» no es el taller que lista a {$core->id} en code",
    );
});

it('acepta relacionados de cualquier catálogo del mismo lenguaje, pero no de otro lenguaje', function () {
    $fixture = ContentFixture::fromBuild();
    $related = $fixture->document->workshops->infra[0]->related;
    $index = count($related->rust);
    $foreign = $fixture->document->lab->go[0]->id;
    $related->rust[] = $foreign;

    expect(fn () => contentRowsOf($fixture))->toThrow(
        InvalidContent::class,
        "curriculum.json: workshops.infra[0].related.rust[{$index}]: «{$foreign}» es de lab en go y se esperaba un ejercicio de rust",
    );
});

it('ata el concepto del Atlas a un ejercicio del recorrido de su lenguaje', function () {
    $fixture = ContentFixture::fromBuild();
    $quest = $fixture->document->quests->rust[0]->id;
    $fixture->document->atlas->rust[0]->labId = $quest;

    expect(fn () => contentRowsOf($fixture))->toThrow(
        InvalidContent::class,
        "curriculum.json: atlas.rust[0].labId: «{$quest}» es de quests en rust y se esperaba lab de rust",
    );
});

it('rechaza un paso de la guía que pide un recurso inexistente', function () {
    $fixture = ContentFixture::fromBuild();
    $step = $fixture->document->guide->tracks->go->modules[0]->steps[0];
    $index = count($step->resourceIds);
    $step->resourceIds[] = 'no-existe';

    expect(fn () => contentRowsOf($fixture))->toThrow(
        InvalidContent::class,
        "curriculum.json: guide.tracks.go.modules[0].steps[0].resourceIds[{$index}]: «no-existe» no es un recurso de guide.resources",
    );
});

it('exige un juego de hashes por ejercicio en el meta, ni más ni menos', function () {
    $missing = ContentFixture::fromBuild();
    $id = $missing->document->lab->rust[0]->id;
    unset($missing->meta['exercises'][$id]);
    expect(fn () => contentRowsOf($missing))
        ->toThrow(InvalidContent::class, "curriculum.meta.json: exercises.{$id}: falta: regenerá los dos archivos juntos");

    $extra = ContentFixture::fromBuild();
    $extra->meta['exercises']['rust-999'] = $extra->meta['exercises'][$id];
    expect(fn () => contentRowsOf($extra))
        ->toThrow(InvalidContent::class, 'curriculum.meta.json: exercises.rust-999: no está en curriculum.json: regenerá los dos archivos juntos');
});
```

Corré `npm run api:test -- --filter='ContentSource|ContentRows'`. Esperado: todas fallan, porque
las clases de `App\Content` todavía no existen. Copiá el resumen en el informe.

- [ ] **Paso 3: `InvalidContent` y `Field`**

`api/app/Content/InvalidContent.php`:

```php
<?php

namespace App\Content;

use RuntimeException;

/**
 * Un curriculum.json o un curriculum.meta.json que content:import no puede cargar. El mensaje
 * nombra el archivo y el campo, como los de tools/content/.
 */
final class InvalidContent extends RuntimeException
{
    public static function at(string $path, string $problem, string $file = 'curriculum.json'): self
    {
        return new self("{$file}: {$path}: {$problem}");
    }
}
```

`api/app/Content/Field.php`:

```php
<?php

namespace App\Content;

use stdClass;

/**
 * Lecturas tipadas de curriculum.json con el lugar del error: cada mensaje nombra el campo
 * (lab.rust[3].tests[1].id), como los de tools/content/.
 */
final class Field
{
    private const ID = '/^[a-z0-9][a-z0-9-]{0,63}$/';

    public static function object(mixed $value, string $path): object
    {
        if (! $value instanceof stdClass) {
            throw InvalidContent::at($path, 'se esperaba un objeto');
        }

        return $value;
    }

    /** @return list<mixed> */
    public static function list(mixed $value, string $path): array
    {
        if (! is_array($value) || ! array_is_list($value)) {
            throw InvalidContent::at($path, 'se esperaba una lista');
        }

        return $value;
    }

    public static function text(object $record, string $key, string $path): string
    {
        $value = $record->{$key} ?? null;
        if (! is_string($value) || trim($value) === '') {
            throw InvalidContent::at("{$path}.{$key}", 'se esperaba un texto');
        }

        return $value;
    }

    public static function optionalText(object $record, string $key, string $path): ?string
    {
        return property_exists($record, $key) ? self::text($record, $key, $path) : null;
    }

    public static function id(object $record, string $key, string $path): string
    {
        $value = self::text($record, $key, $path);
        if (preg_match(self::ID, $value) !== 1) {
            throw InvalidContent::at("{$path}.{$key}", "«{$value}» no es un ID (minúsculas, dígitos y guiones, hasta 64)");
        }

        return $value;
    }

    public static function positiveInt(object $record, string $key, string $path): int
    {
        $value = $record->{$key} ?? null;
        if (! is_int($value) || $value < 1) {
            throw InvalidContent::at("{$path}.{$key}", 'se esperaba un entero positivo');
        }

        return $value;
    }
}
```

- [ ] **Paso 4: `ContentSource`**

`api/app/Content/ContentSource.php`:

```php
<?php

namespace App\Content;

use JsonException;

/**
 * Los dos archivos que genera tools/content/ (build-curriculum.ts), leídos y verificados:
 * curriculum.json tal cual (los bytes que sirve GET /api/content) y decodificado, más su meta,
 * con el sha256 del documento y los hashes de cada ejercicio (ADR 0004). Un meta de otro build
 * se rechaza: sus hashes de corrección no describirían el contenido que se importa.
 */
final readonly class ContentSource
{
    private const SHA256 = '/^[0-9a-f]{64}$/';

    private const COMMIT = '/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/';

    /**
     * @param  array<string, array{contentHash: string, gradingHash: string, starterHash: string}>  $exerciseHashes
     */
    private function __construct(
        public string $document,
        public object $decoded,
        public string $documentHash,
        public ?string $sourceCommit,
        public array $exerciseHashes,
    ) {}

    public static function fromDirectory(string $path): self
    {
        $document = self::read($path, 'curriculum.json');
        $metaText = self::read($path, 'curriculum.meta.json');
        $decoded = Field::object(self::decode($document, 'curriculum.json', false), '(raíz)');
        $meta = self::decode($metaText, 'curriculum.meta.json', true);
        if (! is_array($meta)) {
            throw InvalidContent::at('(raíz)', 'se esperaba un objeto', 'curriculum.meta.json');
        }

        $documentHash = hash('sha256', $document);
        if (($meta['documentHash'] ?? null) !== $documentHash) {
            throw new InvalidContent('curriculum.meta.json no corresponde a este curriculum.json (son de builds distintos): regeneralos juntos con npm run curriculum o reconstruí la imagen.');
        }

        return new self($document, $decoded, $documentHash, self::sourceCommit($meta), self::exerciseHashes($meta));
    }

    private static function read(string $path, string $file): string
    {
        $full = rtrim($path, '/')."/{$file}";
        if (! is_file($full)) {
            throw new InvalidContent("{$file}: no existe en {$path}");
        }

        return file_get_contents($full);
    }

    private static function decode(string $text, string $file, bool $associative): mixed
    {
        try {
            return json_decode($text, $associative, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $error) {
            throw new InvalidContent("{$file}: no es JSON válido: {$error->getMessage()}", previous: $error);
        }
    }

    /** @param array<mixed> $meta */
    private static function sourceCommit(array $meta): ?string
    {
        $commit = $meta['sourceCommit'] ?? null;
        if ($commit !== null && (! is_string($commit) || preg_match(self::COMMIT, $commit) !== 1)) {
            throw InvalidContent::at('sourceCommit', 'se esperaba null o el hash completo de un commit', 'curriculum.meta.json');
        }

        return $commit;
    }

    /**
     * @param  array<mixed>  $meta
     * @return array<string, array{contentHash: string, gradingHash: string, starterHash: string}>
     */
    private static function exerciseHashes(array $meta): array
    {
        $exercises = $meta['exercises'] ?? null;
        if (! is_array($exercises) || ($exercises !== [] && array_is_list($exercises))) {
            throw InvalidContent::at('exercises', 'se esperaba un objeto con los hashes de cada ejercicio', 'curriculum.meta.json');
        }
        foreach ($exercises as $id => $hashes) {
            foreach (['contentHash', 'gradingHash', 'starterHash'] as $key) {
                $hash = is_array($hashes) ? ($hashes[$key] ?? null) : null;
                if (! is_string($hash) || preg_match(self::SHA256, $hash) !== 1) {
                    throw InvalidContent::at("exercises.{$id}.{$key}", 'se esperaba un sha256 en hexadecimal', 'curriculum.meta.json');
                }
            }
        }

        return $exercises;
    }
}
```

- [ ] **Paso 5: `ContentRows`**

`api/app/Content/ContentRows.php`:

```php
<?php

namespace App\Content;

/**
 * Las filas de cada tabla de contenido, armadas desde curriculum.json (ADR 0004).
 *
 * Cada registro va entero en `payload`, como texto JSON con el orden de claves del documento:
 * una columna json de MySQL lo reordenaría. Las columnas propias son las del criterio de
 * modelado (lo que el progreso referencia, se cuenta o necesita una clave foránea) más el
 * título. Antes de que content:import escriba, valida las referencias entre contenidos: un
 * ejercicio que un mundo, un taller o el Atlas todavía usan no puede desaparecer.
 */
final class ContentRows
{
    public const LANGUAGES = ['rust', 'go'];

    public const DOMAINS = ['lowlevel', 'infra', 'play', 'pc'];

    /** @var array<string, list<array<string, int|string|null>>> */
    private array $tables;

    /** @var array<string, array{catalog: string, language: string, domain: ?string}> */
    private array $exercises = [];

    /** @var array<string, string> etiqueta de cada tema, por "lenguaje|tema" */
    private array $topics = [];

    /** @var array<string, array{workshop: string, path: string}> workshopId que declara cada núcleo */
    private array $declaredWorkshops = [];

    private function __construct(private readonly ContentSource $source)
    {
        $this->tables = array_fill_keys(array_keys(ContentTables::KEYS), []);
    }

    public static function from(ContentSource $source): self
    {
        $rows = new self($source);
        $rows->readExercises();
        $rows->readWorlds();
        $rows->readWorkshops();
        $rows->readAtlas();
        $rows->readGuide();

        return $rows;
    }

    /** @return array<string, list<array<string, int|string|null>>> */
    public function tables(): array
    {
        return $this->tables;
    }

    private function readExercises(): void
    {
        $catalogs = ['lab' => self::LANGUAGES, 'quests' => self::LANGUAGES, 'cores' => self::DOMAINS];
        foreach ($catalogs as $catalog => $groups) {
            $byGroup = Field::object($this->source->decoded->{$catalog} ?? null, $catalog);
            foreach ($groups as $group) {
                foreach (Field::list($byGroup->{$group} ?? null, "{$catalog}.{$group}") as $position => $value) {
                    $path = "{$catalog}.{$group}[{$position}]";
                    $this->addExercise($catalog, $group, $position, Field::object($value, $path), $path);
                }
            }
        }
        foreach (array_keys($this->source->exerciseHashes) as $id) {
            if (! isset($this->exercises[$id])) {
                throw InvalidContent::at("exercises.{$id}", 'no está en curriculum.json: regenerá los dos archivos juntos', 'curriculum.meta.json');
            }
        }
    }

    private function addExercise(string $catalog, string $group, int $position, object $exercise, string $path): void
    {
        $id = Field::id($exercise, 'id', $path);
        if (isset($this->exercises[$id])) {
            throw InvalidContent::at("{$path}.id", "«{$id}» se repite");
        }
        $language = Field::text($exercise, 'language', $path);
        $domain = $catalog === 'cores' ? $group : null;
        if (! in_array($language, self::LANGUAGES, true) || ($domain === null && $language !== $group)) {
            throw InvalidContent::at("{$path}.language", "«{$language}» no corresponde a {$catalog}.{$group}");
        }
        $hashes = $this->source->exerciseHashes[$id]
            ?? throw InvalidContent::at("exercises.{$id}", 'falta: regenerá los dos archivos juntos', 'curriculum.meta.json');
        $topicKey = Field::id($exercise, 'topicId', $path);
        $this->addTopic($language, $topicKey, Field::text($exercise, 'topic', $path), "{$path}.topic");
        $workshop = Field::optionalText($exercise, 'workshopId', $path);
        if ($workshop !== null) {
            $this->declaredWorkshops[$id] = ['workshop' => $workshop, 'path' => "{$path}.workshopId"];
        }

        $this->exercises[$id] = ['catalog' => $catalog, 'language' => $language, 'domain' => $domain];
        $this->tables['exercises'][] = [
            'id' => $id,
            'language' => $language,
            'catalog' => $catalog,
            'domain' => $domain,
            'position' => $position,
            'topic_key' => $topicKey,
            'stage' => Field::positiveInt($exercise, 'stage', $path),
            'level' => Field::optionalText($exercise, 'level', $path),
            'title' => Field::text($exercise, 'title', $path),
            'content_hash' => $hashes['contentHash'],
            'grading_hash' => $hashes['gradingHash'],
            'starter_hash' => $hashes['starterHash'],
            'payload' => self::payload($exercise),
        ];
        $this->addTests($id, Field::list($exercise->tests ?? null, "{$path}.tests"), "{$path}.tests");
    }

    private function addTopic(string $language, string $key, string $label, string $path): void
    {
        $known = $this->topics["{$language}|{$key}"] ?? null;
        if ($known === null) {
            $this->topics["{$language}|{$key}"] = $label;
            $this->tables['topics'][] = ['language' => $language, 'topic_key' => $key, 'label' => $label];
        } elseif ($known !== $label) {
            throw InvalidContent::at($path, "el tema {$key} de {$language} ya se llama «{$known}» y acá dice «{$label}»");
        }
    }

    /** @param list<mixed> $tests */
    private function addTests(string $exerciseId, array $tests, string $path): void
    {
        if ($tests === []) {
            throw InvalidContent::at($path, 'se esperaba al menos una prueba');
        }
        $seen = [];
        foreach ($tests as $position => $value) {
            $testPath = "{$path}[{$position}]";
            $test = Field::object($value, $testPath);
            $this->tables['exercise_tests'][] = [
                'exercise_id' => $exerciseId,
                'test_key' => $this->uniqueId($test, $testPath, $seen),
                'position' => $position,
                'label' => Field::text($test, 'label', $testPath),
                'expression' => Field::text($test, 'expression', $testPath),
            ];
        }
    }

    private function readWorlds(): void
    {
        $campaign = Field::object($this->source->decoded->campaign ?? null, 'campaign');
        $seen = [];
        foreach (self::LANGUAGES as $language) {
            foreach (Field::list($campaign->{$language} ?? null, "campaign.{$language}") as $position => $value) {
                $path = "campaign.{$language}[{$position}]";
                $world = Field::object($value, $path);
                $id = $this->uniqueId($world, $path, $seen);
                $this->tables['worlds'][] = [
                    'id' => $id,
                    'language' => $language,
                    'position' => $position,
                    'level' => Field::text($world, 'level', $path),
                    'title' => Field::text($world, 'title', $path),
                    'payload' => self::payload($world),
                ];
                $boss = Field::id($world, 'bossId', $path);
                $challenges = Field::list($world->challengeIds ?? null, "{$path}.challengeIds");
                if (! in_array($boss, $challenges, true)) {
                    throw InvalidContent::at("{$path}.bossId", "«{$boss}» no está en challengeIds");
                }
                $members = [];
                foreach (Field::list($world->trainingIds ?? null, "{$path}.trainingIds") as $index => $exerciseId) {
                    $this->addWorldMember($members, $id, $exerciseId, 'training', $index, 'lab', $language, "{$path}.trainingIds[{$index}]");
                }
                foreach ($challenges as $index => $exerciseId) {
                    $role = $exerciseId === $boss ? 'boss' : 'challenge';
                    $this->addWorldMember($members, $id, $exerciseId, $role, $index, 'quests', $language, "{$path}.challengeIds[{$index}]");
                }
            }
        }
    }

    /** @param array<string, true> $members */
    private function addWorldMember(array &$members, string $worldId, mixed $exerciseId, string $role, int $position, string $catalog, string $language, string $path): void
    {
        $exercise = $this->reference($exerciseId, $path, $catalog, $language);
        if (isset($members[$exercise])) {
            throw InvalidContent::at($path, "«{$exercise}» ya está en el mundo");
        }
        $members[$exercise] = true;
        $this->tables['world_exercises'][] = ['world_id' => $worldId, 'exercise_id' => $exercise, 'role' => $role, 'position' => $position];
    }

    private function readWorkshops(): void
    {
        $workshops = Field::object($this->source->decoded->workshops ?? null, 'workshops');
        $seen = [];
        $owners = [];
        foreach (self::DOMAINS as $domain) {
            foreach (Field::list($workshops->{$domain} ?? null, "workshops.{$domain}") as $position => $value) {
                $path = "workshops.{$domain}[{$position}]";
                $workshop = Field::object($value, $path);
                $id = $this->uniqueId($workshop, $path, $seen);
                $this->tables['workshops'][] = [
                    'id' => $id,
                    'domain' => $domain,
                    'position' => $position,
                    'level' => Field::text($workshop, 'level', $path),
                    'title' => Field::text($workshop, 'title', $path),
                    'payload' => self::payload($workshop),
                ];
                $this->addWorkshopExercises($id, $domain, $workshop, $path, $owners);
                $this->addWorkshopObjectives($id, $workshop, $path);
                foreach (Field::list($workshop->steps ?? null, "{$path}.steps") as $index => $stepValue) {
                    $stepPath = "{$path}.steps[{$index}]";
                    $this->tables['workshop_steps'][] = [
                        'workshop_id' => $id,
                        'position' => $index,
                        'title' => Field::text(Field::object($stepValue, $stepPath), 'title', $stepPath),
                    ];
                }
            }
        }
        // Los núcleos de infra repiten el vínculo en workshopId: tiene que ser el taller que los
        // lista en code.
        foreach ($this->declaredWorkshops as $core => ['workshop' => $workshop, 'path' => $path]) {
            if (($owners[$core] ?? null) !== $workshop) {
                throw InvalidContent::at($path, "«{$workshop}» no es el taller que lista a {$core} en code");
            }
        }
    }

    /** @param array<string, string> $owners taller de cada núcleo, por ID de ejercicio */
    private function addWorkshopExercises(string $id, string $domain, object $workshop, string $path, array &$owners): void
    {
        // Los núcleos salen de `code`, uno por lenguaje.
        $code = Field::object($workshop->code ?? null, "{$path}.code");
        foreach (self::LANGUAGES as $index => $language) {
            $core = $this->reference($code->{$language} ?? null, "{$path}.code.{$language}", 'cores', $language);
            if ($this->exercises[$core]['domain'] !== $domain) {
                throw InvalidContent::at("{$path}.code.{$language}", "«{$core}» es un núcleo de {$this->exercises[$core]['domain']}");
            }
            $owners[$core] = $id;
            $this->tables['workshop_exercises'][] = ['workshop_id' => $id, 'exercise_id' => $core, 'relation' => 'core', 'position' => $index];
        }
        // Los relacionados pueden ser del recorrido o desafíos, del lenguaje de su lista.
        $related = Field::object($workshop->related ?? null, "{$path}.related");
        $seen = [];
        foreach (self::LANGUAGES as $language) {
            foreach (Field::list($related->{$language} ?? null, "{$path}.related.{$language}") as $index => $exerciseId) {
                $relatedPath = "{$path}.related.{$language}[{$index}]";
                $exercise = $this->reference($exerciseId, $relatedPath, null, $language);
                if (isset($seen[$exercise])) {
                    throw InvalidContent::at($relatedPath, "«{$exercise}» se repite");
                }
                $seen[$exercise] = true;
                $this->tables['workshop_exercises'][] = ['workshop_id' => $id, 'exercise_id' => $exercise, 'relation' => 'related', 'position' => $index];
            }
        }
    }

    private function addWorkshopObjectives(string $id, object $workshop, string $path): void
    {
        $seen = [];
        foreach (Field::list($workshop->objectives ?? null, "{$path}.objectives") as $index => $value) {
            $objectivePath = "{$path}.objectives[{$index}]";
            $objective = Field::object($value, $objectivePath);
            $this->tables['workshop_objectives'][] = [
                'workshop_id' => $id,
                'objective_key' => $this->uniqueId($objective, $objectivePath, $seen),
                'position' => $index,
                'label' => Field::text($objective, 'label', $objectivePath),
            ];
        }
    }

    private function readAtlas(): void
    {
        $atlas = Field::object($this->source->decoded->atlas ?? null, 'atlas');
        $seen = [];
        foreach (self::LANGUAGES as $language) {
            foreach (Field::list($atlas->{$language} ?? null, "atlas.{$language}") as $position => $value) {
                $path = "atlas.{$language}[{$position}]";
                $concept = Field::object($value, $path);
                $this->tables['atlas_concepts'][] = [
                    'id' => $this->uniqueId($concept, $path, $seen),
                    'language' => $language,
                    'position' => $position,
                    'level' => Field::text($concept, 'level', $path),
                    'category' => Field::text($concept, 'category', $path),
                    'title' => Field::text($concept, 'title', $path),
                    'lab_exercise_id' => $this->reference($concept->labId ?? null, "{$path}.labId", 'lab', $language),
                    'payload' => self::payload($concept),
                ];
            }
        }
    }

    private function readGuide(): void
    {
        $guide = Field::object($this->source->decoded->guide ?? null, 'guide');
        $resources = [];
        foreach (Field::list($guide->resources ?? null, 'guide.resources') as $position => $value) {
            $path = "guide.resources[{$position}]";
            $resource = Field::object($value, $path);
            $this->tables['guide_resources'][] = [
                'id' => $this->uniqueId($resource, $path, $resources),
                'position' => $position,
                'title' => Field::text($resource, 'title', $path),
                'payload' => self::payload($resource),
            ];
        }
        $tracks = Field::object($guide->tracks ?? null, 'guide.tracks');
        $steps = [];
        foreach (self::LANGUAGES as $language) {
            $track = Field::object($tracks->{$language} ?? null, "guide.tracks.{$language}");
            foreach (Field::list($track->modules ?? null, "guide.tracks.{$language}.modules") as $modulePosition => $moduleValue) {
                $modulePath = "guide.tracks.{$language}.modules[{$modulePosition}]";
                $module = Field::object($moduleValue, $modulePath);
                $moduleKey = Field::id($module, 'id', $modulePath);
                foreach (Field::list($module->steps ?? null, "{$modulePath}.steps") as $position => $stepValue) {
                    $path = "{$modulePath}.steps[{$position}]";
                    $step = Field::object($stepValue, $path);
                    foreach (Field::list($step->resourceIds ?? null, "{$path}.resourceIds") as $index => $resourceId) {
                        if (! is_string($resourceId) || ! isset($resources[$resourceId])) {
                            throw InvalidContent::at("{$path}.resourceIds[{$index}]", self::quote($resourceId).' no es un recurso de guide.resources');
                        }
                    }
                    $this->tables['guide_steps'][] = [
                        'id' => $this->uniqueId($step, $path, $steps),
                        'language' => $language,
                        'module_key' => $moduleKey,
                        'module_position' => $modulePosition,
                        'position' => $position,
                        'title' => Field::text($step, 'title', $path),
                        'payload' => self::payload($step),
                    ];
                }
            }
        }
    }

    /** Un ejercicio de curriculum.json del catálogo y el lenguaje esperados (cualquier catálogo si es null). */
    private function reference(mixed $exerciseId, string $path, ?string $catalog, string $language): string
    {
        $exercise = is_string($exerciseId) ? ($this->exercises[$exerciseId] ?? null) : null;
        if ($exercise === null) {
            throw InvalidContent::at($path, self::quote($exerciseId).' no es un ejercicio de curriculum.json');
        }
        if (($catalog !== null && $exercise['catalog'] !== $catalog) || $exercise['language'] !== $language) {
            $expected = ($catalog ?? 'un ejercicio')." de {$language}";
            throw InvalidContent::at($path, "«{$exerciseId}» es de {$exercise['catalog']} en {$exercise['language']} y se esperaba {$expected}");
        }

        return $exerciseId;
    }

    /** @param array<string, true> $seen */
    private function uniqueId(object $record, string $path, array &$seen): string
    {
        $id = Field::id($record, 'id', $path);
        if (isset($seen[$id])) {
            throw InvalidContent::at("{$path}.id", "«{$id}» se repite");
        }
        $seen[$id] = true;

        return $id;
    }

    private static function quote(mixed $value): string
    {
        return '«'.(is_string($value) ? $value : json_encode($value)).'»';
    }

    private static function payload(object $record): string
    {
        return json_encode($record, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }
}
```

- [ ] **Paso 6: Verificar**

```bash
npm run api:test 2>&1 | grep -E 'Tests:|FAIL'
npm run api:format:check && git diff --check
```

Esperado: 0 failed, con las 18 pruebas nuevas en verde. Pint, limpio: si marca algo, se
corrige a mano según su diff.

- [ ] **Paso 7: Commit**

```bash
git add api/app/Content/InvalidContent.php api/app/Content/Field.php api/app/Content/ContentSource.php api/app/Content/ContentRows.php api/tests/Support/ContentFixture.php api/tests/Feature/ContentSourceTest.php api/tests/Feature/ContentRowsTest.php
git commit -m "feat(api): lectura de curriculum.json y su meta, con filas y referencias validadas"
```

---

### Tarea 6: `content:import`

**Archivos:**

- Crear: `api/app/Content/ContentDiff.php`
- Crear: `api/app/Content/ContentConsistency.php`
- Crear: `api/app/Content/ImportResult.php`
- Crear: `api/app/Content/ContentImporter.php`
- Crear: `api/app/Console/Commands/ImportContent.php`
- Modificar: `api/tests/Pest.php` y `api/phpunit.xml` (suite `Content`)
- Crear: `api/tests/Content/ImportContentTest.php`

**Interfaces:**

- Consume: `ContentSource`, `ContentRows`, `InvalidContent`, `ContentTables` y `ContentFixture`
  (tareas 4 y 5).
- Produce:
  - `php artisan content:import [--dry-run] [--isolated[=código]]`;
  - `content_imports`, cuya fila más nueva es lo que sirve la tarea 7 (`document_hash` y
    `document`).

- [ ] **Paso 1: La suite `Content`**

Las pruebas de esta suite usan `DatabaseTruncation`, porque así `content:import` corre con
transacciones reales: bajo `RefreshDatabase`, su `DB::transaction` sería un savepoint dentro de la
transacción de la prueba, y la prueba del rollback no probaría nada.

En `api/tests/Pest.php`, agregá `use Illuminate\Foundation\Testing\DatabaseTruncation;` y, al
final:

```php

// content:import abre y confirma su propia transacción: estas pruebas vacían las tablas antes de
// cada una (DatabaseTruncation, ADR 0004) en lugar de envolverlas en una transacción, para que el
// import corra como en producción y el rollback de un error se pueda verificar.
pest()->extend(TestCase::class)
    ->use(DatabaseTruncation::class)
    ->in('Content');
```

En `api/phpunit.xml`, después de la `<testsuite name="Feature">`, agregá:

```xml
        <testsuite name="Content">
            <directory>tests/Content</directory>
        </testsuite>
```

- [ ] **Paso 2: Pruebas que fallan**

Creá `api/tests/Content/ImportContentTest.php`:

```php
<?php

use App\Content\ContentConsistency;
use App\Content\ContentRows;
use App\Content\ContentSource;
use App\Content\ContentTables;
use App\Content\InvalidContent;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\ContentFixture;

afterEach(fn () => ContentFixture::cleanup());

/**
 * Registros que trae el documento, contados desde el JSON y no desde el importador.
 *
 * @return array<string, int>
 */
function importedDocumentCounts(object $document): array
{
    $count = fn (object $groups): int => array_sum(array_map('count', (array) $groups));

    return [
        'exercises' => $count($document->lab) + $count($document->quests) + $count($document->cores),
        'worlds' => $count($document->campaign),
        'workshops' => $count($document->workshops),
        'atlas_concepts' => $count($document->atlas),
        'guide_resources' => count($document->guide->resources),
    ];
}

/** @return list<string> sentencias que escriben, mientras corre $run */
function contentWritesDuring(callable $run): array
{
    $writes = [];
    DB::listen(function ($query) use (&$writes) {
        if (preg_match('/^\s*(insert|update|delete|truncate)\b/i', $query->sql) === 1) {
            $writes[] = $query->sql;
        }
    });
    $run();

    return $writes;
}

it('importa el contenido de la imagen y registra el documento tal cual', function () {
    $document = file_get_contents(resource_path('content/curriculum.json'));

    $this->artisan('content:import')->expectsOutputToContain('Importado el contenido sha256')->assertExitCode(0);

    foreach (importedDocumentCounts(json_decode($document)) as $table => $expected) {
        expect(DB::table($table)->where('status', 'active')->count())->toBe($expected);
    }
    $import = DB::table('content_imports')->sole();
    expect($import->document)->toBe($document)
        ->and($import->document_hash)->toBe(hash('sha256', $document))
        ->and($import->source_commit)->toBeNull();
});

it('con el mismo documento no escribe nada: migrate lo corre en cada up', function () {
    $this->artisan('content:import')->assertExitCode(0);

    $writes = contentWritesDuring(function () {
        $this->artisan('content:import')->expectsOutputToContain('ya está importado')->assertExitCode(0);
    });

    expect($writes)->toBe([])->and(DB::table('content_imports')->count())->toBe(1);
});

it('retira lo que desaparece sin borrarlo y lo reactiva si vuelve', function () {
    $this->artisan('content:import')->assertExitCode(0);
    $fixture = ContentFixture::fromBuild();
    $gone = $fixture->unreferencedLabExercise();
    $total = DB::table('exercises')->count();

    config(['content.path' => $fixture->withoutExercise($gone)->write()]);
    $this->artisan('content:import')->expectsOutputToContain("Retirados: 1 ({$gone})")->assertExitCode(0);

    $row = DB::table('exercises')->where('id', $gone)->first();
    expect($row->status)->toBe('deprecated')
        ->and($row->retired_at)->not->toBeNull()
        ->and(DB::table('exercises')->count())->toBe($total)
        ->and(DB::table('exercise_tests')->where('exercise_id', $gone)->pluck('status')->unique()->all())->toBe(['deprecated']);

    config(['content.path' => resource_path('content')]);
    $this->artisan('content:import')->expectsOutputToContain("Ejercicios nuevos: 1 ({$gone})")->assertExitCode(0);

    $back = DB::table('exercises')->where('id', $gone)->first();
    expect($back->status)->toBe('active')->and($back->retired_at)->toBeNull();
});

it('--dry-run muestra nuevos, cambios de corrección, de texto y retirados, sin escribir nada', function () {
    $base = ContentFixture::fromBuild();
    $returning = $base->unreferencedLabExercise('rust');
    config(['content.path' => $base->withoutExercise($returning)->write()]);
    $this->artisan('content:import')->assertExitCode(0);

    $next = ContentFixture::fromBuild();
    $graded = $next->document->quests->go[0]->id;
    $next->exercise($graded)->tests[0]->expression .= ' && true';
    $next->meta['exercises'][$graded]['gradingHash'] = str_repeat('a', 64);
    $texted = $next->document->quests->go[1]->id;
    $next->exercise($texted)->intro .= ' (revisado)';
    $next->meta['exercises'][$texted]['contentHash'] = str_repeat('b', 64);
    $retired = $next->unreferencedLabExercise('go');
    config(['content.path' => $next->withoutExercise($retired)->write()]);

    $writes = contentWritesDuring(function () use ($returning, $graded, $texted, $retired) {
        $this->artisan('content:import', ['--dry-run' => true])
            ->expectsOutputToContain('no se escribió nada')
            ->expectsOutputToContain("Ejercicios nuevos: 1 ({$returning})")
            ->expectsOutputToContain("Cambios de corrección: 1 ({$graded})")
            ->expectsOutputToContain("Cambios de texto: 1 ({$texted})")
            ->expectsOutputToContain("Retirados: 1 ({$retired})")
            ->assertExitCode(0);
    });

    expect($writes)->toBe([])->and(DB::table('content_imports')->count())->toBe(1);
});

it('rechaza un meta de otro build y no escribe nada', function () {
    config(['content.path' => ContentFixture::fromBuild()->write(staleMeta: true)]);

    $this->artisan('content:import')->expectsOutputToContain('no corresponde a este curriculum.json')->assertExitCode(1);

    expect(DB::table('content_imports')->count())->toBe(0)->and(DB::table('exercises')->count())->toBe(0);
});

it('no deja retirar un ejercicio que un mundo todavía usa, y no escribe nada', function () {
    $fixture = ContentFixture::fromBuild();
    $used = $fixture->document->campaign->rust[0]->trainingIds[0];
    config(['content.path' => $fixture->withoutExercise($used)->write()]);

    $this->artisan('content:import')
        ->expectsOutputToContain("campaign.rust[0].trainingIds[0]: «{$used}» no es un ejercicio de curriculum.json")
        ->assertExitCode(1);

    expect(DB::table('content_imports')->count())->toBe(0)->and(DB::table('exercises')->count())->toBe(0);
});

it('un error de la base a mitad del import no deja nada a medias', function () {
    $fixture = ContentFixture::fromBuild();
    // atlas_concepts.title es varchar(255) y MySQL estricto corta: el error llega después de
    // escribir ejercicios, mundos y talleres en la misma transacción.
    $concepts = $fixture->document->atlas->go;
    $concepts[count($concepts) - 1]->title = str_repeat('x', 300);
    config(['content.path' => $fixture->write()]);

    expect(fn () => Artisan::call('content:import'))->toThrow(QueryException::class);

    foreach ([...array_keys(ContentTables::KEYS), 'content_imports'] as $table) {
        expect(DB::table($table)->count())->toBe(0);
    }
});

it('verifica que las filas activas coincidan con el documento', function () {
    $this->artisan('content:import')->assertExitCode(0);
    $rows = ContentRows::from(ContentSource::fromDirectory(resource_path('content')));
    ContentConsistency::assertMatches($rows);

    DB::table('exercises')->where('id', $rows->tables()['exercises'][0]['id'])->update(['position' => 999]);

    expect(fn () => ContentConsistency::assertMatches($rows))
        ->toThrow(InvalidContent::class, 'las filas activas de exercises no coinciden con el documento');
});

it('acepta --isolated=1, como lo corre migrate', function () {
    $this->artisan('content:import', ['--isolated' => '1'])->assertExitCode(0);

    expect(DB::table('content_imports')->count())->toBe(1);
});
```

Corré `npm run api:test -- --filter=ImportContent`. Esperado: todas fallan. Primero falla el
comando, que no existe (`The command "content:import" does not exist`), y después las clases.
Copiá el resumen en el informe.

- [ ] **Paso 3: `ContentDiff` e `ImportResult`**

`api/app/Content/ContentDiff.php`:

```php
<?php

namespace App\Content;

use Illuminate\Support\Facades\DB;

/**
 * Lo que cambia un import en los ejercicios, contra lo que hay en la base (ADR 0004, --dry-run):
 * nuevos (o que vuelven), con la corrección cambiada, con sólo el texto cambiado y retirados.
 */
final readonly class ContentDiff
{
    /**
     * @param  list<string>  $new
     * @param  list<string>  $gradingChanged
     * @param  list<string>  $textChanged
     * @param  list<string>  $retired
     */
    public function __construct(
        public array $new,
        public array $gradingChanged,
        public array $textChanged,
        public array $retired,
    ) {}

    public static function between(ContentRows $rows): self
    {
        $stored = DB::table('exercises')->get(['id', 'status', 'content_hash', 'grading_hash'])->keyBy('id');
        $new = $grading = $text = [];
        $incoming = [];
        foreach ($rows->tables()['exercises'] as $exercise) {
            $incoming[$exercise['id']] = true;
            $previous = $stored->get($exercise['id']);
            if ($previous === null || $previous->status === 'deprecated') {
                $new[] = $exercise['id'];
            } elseif ($previous->grading_hash !== $exercise['grading_hash']) {
                $grading[] = $exercise['id'];
            } elseif ($previous->content_hash !== $exercise['content_hash']) {
                $text[] = $exercise['id'];
            }
        }
        $retired = $stored
            ->filter(fn (object $row) => $row->status === 'active' && ! isset($incoming[$row->id]))
            ->keys()->values()->all();

        return new self($new, $grading, $text, $retired);
    }
}
```

`api/app/Content/ImportResult.php`:

```php
<?php

namespace App\Content;

/** Lo que hizo content:import, o lo que haría con --dry-run. */
final readonly class ImportResult
{
    /** @param array<string, int> $counts filas por tabla */
    private function __construct(
        public string $status,
        public string $documentHash,
        public ?ContentDiff $diff = null,
        public array $counts = [],
    ) {}

    public static function unchanged(string $documentHash): self
    {
        return new self('unchanged', $documentHash);
    }

    /** @param array<string, int> $counts */
    public static function preview(string $documentHash, ContentDiff $diff, array $counts): self
    {
        return new self('preview', $documentHash, $diff, $counts);
    }

    /** @param array<string, int> $counts */
    public static function imported(string $documentHash, ContentDiff $diff, array $counts): self
    {
        return new self('imported', $documentHash, $diff, $counts);
    }
}
```

- [ ] **Paso 4: `ContentConsistency` y `ContentImporter`**

`api/app/Content/ContentConsistency.php`:

```php
<?php

namespace App\Content;

use Illuminate\Support\Facades\DB;

/**
 * Las filas activas de cada tabla son exactamente las del documento: mismas claves, posiciones,
 * roles, hashes y payload. GET /api/content sirve el documento y nada lee estas tablas hasta
 * D1, así que un import que las dejara mal recién se notaría entonces. Corre dentro de la
 * transacción del import: si algo no coincide, lanza y la transacción se revierte.
 */
final class ContentConsistency
{
    public static function assertMatches(ContentRows $rows): void
    {
        foreach ($rows->tables() as $table => $expected) {
            $columns = $expected === [] ? ContentTables::KEYS[$table] : array_keys($expected[0]);
            $stored = DB::table($table)->where('status', 'active')->get($columns)
                ->map(fn (object $row) => self::fingerprint((array) $row))
                ->sort()->values()->all();
            $wanted = collect($expected)
                ->map(fn (array $row) => self::fingerprint($row))
                ->sort()->values()->all();
            if ($stored !== $wanted) {
                $missing = count(array_diff($wanted, $stored));
                $extra = count(array_diff($stored, $wanted));
                throw new InvalidContent("las filas activas de {$table} no coinciden con el documento: faltan {$missing} y sobran {$extra}");
            }
        }
    }

    /** @param array<string, mixed> $row */
    private static function fingerprint(array $row): string
    {
        return json_encode(array_map(fn ($value) => $value === null ? null : (string) $value, $row), JSON_THROW_ON_ERROR);
    }
}
```

`api/app/Content/ContentImporter.php`:

```php
<?php

namespace App\Content;

use DateTimeInterface;
use Illuminate\Support\Facades\DB;

/**
 * content:import (ADR 0004). En una transacción:
 * - upsert por clave natural en cada tabla de contenido;
 * - retiro de lo que ya no está, nunca DELETE ni TRUNCATE;
 * - verificación de que las filas activas coincidan con el documento;
 * - registro del import con el documento tal cual, que es lo que sirve GET /api/content.
 * Si el último import ya es este documento, no escribe nada.
 */
final class ContentImporter
{
    public function preview(ContentSource $source): ImportResult
    {
        if ($this->isLatest($source)) {
            return ImportResult::unchanged($source->documentHash);
        }
        $rows = ContentRows::from($source);

        return ImportResult::preview($source->documentHash, ContentDiff::between($rows), self::counts($rows));
    }

    public function import(ContentSource $source): ImportResult
    {
        if ($this->isLatest($source)) {
            return ImportResult::unchanged($source->documentHash);
        }
        $rows = ContentRows::from($source);
        $diff = ContentDiff::between($rows);

        DB::transaction(function () use ($rows, $source) {
            $now = now();
            foreach (ContentTables::KEYS as $table => $keys) {
                $this->upsert($table, $keys, $rows->tables()[$table], $now);
                $this->retireMissing($table, $keys, $rows->tables()[$table], $now);
            }
            ContentConsistency::assertMatches($rows);
            DB::table('content_imports')->insert([
                'document_hash' => $source->documentHash,
                'source_commit' => $source->sourceCommit,
                'counts' => json_encode(self::counts($rows), JSON_THROW_ON_ERROR),
                'document' => $source->document,
                'created_at' => $now,
            ]);
        });

        return ImportResult::imported($source->documentHash, $diff, self::counts($rows));
    }

    private function isLatest(ContentSource $source): bool
    {
        return DB::table('content_imports')->orderByDesc('id')->value('document_hash') === $source->documentHash;
    }

    /**
     * @param  list<string>  $keys
     * @param  list<array<string, int|string|null>>  $rows
     */
    private function upsert(string $table, array $keys, array $rows, DateTimeInterface $now): void
    {
        if ($rows === []) {
            return;
        }
        $lifecycle = ['status' => 'active', 'retired_at' => null, 'created_at' => $now, 'updated_at' => $now];
        $stamped = array_map(fn (array $row) => $row + $lifecycle, $rows);
        $update = array_values(array_diff(array_keys($stamped[0]), [...$keys, 'created_at']));
        // Tandas de 100: el payload de un ejercicio ronda los 4 KB.
        foreach (array_chunk($stamped, 100) as $chunk) {
            DB::table($table)->upsert($chunk, $keys, $update);
        }
    }

    /**
     * Lo activo que no vino en este documento queda `deprecated`, con retired_at.
     *
     * @param  list<string>  $keys
     * @param  list<array<string, int|string|null>>  $rows
     */
    private function retireMissing(string $table, array $keys, array $rows, DateTimeInterface $now): void
    {
        $query = DB::table($table)->where('status', 'active');
        if ($rows !== []) {
            $grammar = DB::getQueryGrammar();
            $tuple = '('.implode(', ', array_map(fn (string $key) => $grammar->wrap($key), $keys)).')';
            $placeholder = '('.implode(', ', array_fill(0, count($keys), '?')).')';
            $bindings = [];
            foreach ($rows as $row) {
                foreach ($keys as $key) {
                    $bindings[] = $row[$key];
                }
            }
            $query->whereRaw("{$tuple} not in (".implode(', ', array_fill(0, count($rows), $placeholder)).')', $bindings);
        }
        $query->update(['status' => 'deprecated', 'retired_at' => $now, 'updated_at' => $now]);
    }

    /** @return array<string, int> */
    private static function counts(ContentRows $rows): array
    {
        return array_map('count', $rows->tables());
    }
}
```

- [ ] **Paso 5: El comando**

`api/app/Console/Commands/ImportContent.php`:

```php
<?php

namespace App\Console\Commands;

use App\Content\ContentImporter;
use App\Content\ContentSource;
use App\Content\ImportResult;
use App\Content\InvalidContent;
use DateInterval;
use DateTimeInterface;
use Illuminate\Console\Command;
use Illuminate\Contracts\Console\Isolatable;

/**
 * Carga en MySQL el contenido que generó tools/content/ (config/content.php). Lo corre el
 * servicio migrate en cada `up`, con --isolated=1: dos imports a la vez no se pisan (el lock vive
 * en la caché, que en el stack es la tabla cache) y, si el lock está tomado, sale con 1 en lugar
 * de saltear el import en silencio.
 */
final class ImportContent extends Command implements Isolatable
{
    protected $signature = 'content:import {--dry-run : Muestra qué cambiaría, sin escribir nada}';

    protected $description = 'Importa curriculum.json a las tablas de contenido (ADR 0004)';

    /** Un import tarda segundos: si uno se corta, su lock no bloquea más de 5 minutos (Laravel: una hora). */
    public function isolationLockExpiresAt(): DateTimeInterface|DateInterval
    {
        return now()->plus(minutes: 5);
    }

    public function handle(ContentImporter $importer): int
    {
        try {
            $source = ContentSource::fromDirectory(config('content.path'));
            $result = $this->option('dry-run') ? $importer->preview($source) : $importer->import($source);
        } catch (InvalidContent $error) {
            $this->error($error->getMessage());

            return self::FAILURE;
        }

        if ($result->status === 'unchanged') {
            $this->info("El contenido ya está importado (sha256 {$result->documentHash}): no hay nada que hacer.");

            return self::SUCCESS;
        }
        $this->info($result->status === 'preview'
            ? "Simulación con el contenido sha256 {$result->documentHash}: no se escribió nada."
            : "Importado el contenido sha256 {$result->documentHash}.");
        $this->summary($result);

        return self::SUCCESS;
    }

    private function summary(ImportResult $result): void
    {
        $this->line('Filas: '.collect($result->counts)->map(fn (int $count, string $table) => "{$table} {$count}")->implode(', '));
        $this->report('Ejercicios nuevos', $result->diff->new);
        $this->report('Cambios de corrección', $result->diff->gradingChanged);
        $this->report('Cambios de texto', $result->diff->textChanged);
        $this->report('Retirados', $result->diff->retired);
    }

    /** @param list<string> $ids */
    private function report(string $label, array $ids): void
    {
        $shown = array_slice($ids, 0, 10);
        $rest = count($ids) - count($shown);
        $detail = $ids === []
            ? 'ninguno'
            : count($ids).' ('.implode(', ', $shown).($rest > 0 ? " y {$rest} más" : '').')';
        $this->line("{$label}: {$detail}");
    }
}
```

- [ ] **Paso 6: Verificar**

```bash
npm run api:test 2>&1 | grep -E 'Tests:|FAIL'
npm run api:format:check && git diff --check
```

Esperado: 0 failed, con las 9 pruebas nuevas en verde. Las suites `Feature` y `Content` corren
juntas en la misma pasada. Pint, limpio.

- [ ] **Paso 7: Commit**

```bash
git add api/app/Content/ContentDiff.php api/app/Content/ContentConsistency.php api/app/Content/ImportResult.php api/app/Content/ContentImporter.php api/app/Console/Commands/ImportContent.php api/tests/Pest.php api/phpunit.xml api/tests/Content/ImportContentTest.php
git commit -m "feat(api): content:import idempotente, sin borrar y con las filas verificadas contra el documento"
```

---

### Tarea 7: `GET /api/content`

**Archivos:**

- Crear: `api/app/Http/Controllers/ContentController.php`
- Modificar: `api/routes/api.php`
- Crear: `api/tests/Content/ContentEndpointTest.php`
- Modificar: `api/scripts/smoke.sh`

**Interfaces:**

- Consume: `content_imports` (tarea 6).
- Produce: `GET /api/content`. Responde 200 con el documento, `Content-Type: application/json`,
  `ETag: "<document_hash>"` y `Cache-Control` con `no-cache` y `private`. Responde 304 ante un
  `If-None-Match` que coincida, fuerte o débil, y 503 en JSON si todavía no hubo import.

- [ ] **Paso 1: Pruebas que fallan**

Creá `api/tests/Content/ContentEndpointTest.php`:

```php
<?php

use Tests\Support\ContentFixture;

afterEach(fn () => ContentFixture::cleanup());

it('responde 503 en JSON si todavía no hubo import', function () {
    $this->get('/api/content')
        ->assertStatus(503)
        ->assertHeader('Content-Type', 'application/json')
        ->assertJsonPath('message', 'Todavía no hay contenido importado: corré php artisan content:import.');
});

it('devuelve byte a byte el curriculum.json importado, con su sha256 como ETag', function () {
    $path = resource_path('content');
    $this->artisan('content:import')->assertExitCode(0);

    $response = $this->get('/api/content');

    $response->assertOk()->assertHeader('Content-Type', 'application/json');
    expect($response->getContent())->toBe(file_get_contents("{$path}/curriculum.json"))
        ->and($response->headers->get('ETag'))->toBe('"'.hash_file('sha256', "{$path}/curriculum.json").'"');
});

it('responde 304 al ETag fuerte y al débil que reenvía el navegador cuando Nginx comprime', function () {
    $this->artisan('content:import')->assertExitCode(0);
    $etag = $this->get('/api/content')->headers->get('ETag');

    $this->withHeaders(['If-None-Match' => $etag])->get('/api/content')->assertStatus(304);
    $this->withHeaders(['If-None-Match' => "W/{$etag}"])->get('/api/content')->assertStatus(304);
    $this->withHeaders(['If-None-Match' => '"otro"'])->get('/api/content')->assertOk();
});

it('pide revalidar en cada carga y no deja que un proxy lo guarde', function () {
    $this->artisan('content:import')->assertExitCode(0);

    expect($this->get('/api/content')->headers->get('Cache-Control'))->toContain('no-cache')->toContain('private');
});

it('sirve el último import', function () {
    $this->artisan('content:import')->assertExitCode(0);
    $fixture = ContentFixture::fromBuild();
    $fixture->document->guide->sources[0]->note = 'Nota nueva';
    $directory = $fixture->write();
    config(['content.path' => $directory]);
    $this->artisan('content:import')->assertExitCode(0);

    expect($this->get('/api/content')->getContent())->toBe(file_get_contents("{$directory}/curriculum.json"));
});
```

En `api/scripts/smoke.sh`:

- en el comentario del principio, cambiá «MySQL no: ninguna ruta de C1 usa la base.» por «MySQL
  también: /api/content lee el último content:import.»;
- después de `fail=0`, agregá:

```sh
# El cuerpo de /api/content va a un temporal, que se borra al salir.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# sha256 portable: Linux trae sha256sum y macOS, shasum.
sha256() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum | cut -d' ' -f1; else shasum -a 256 | cut -d' ' -f1; fi
}
```

- antes de `exit "$fail"`, agregá:

```sh
# /api/content: el documento del último content:import (1,3 MB) pasa entero por Nginx, con
# disco de sólo lectura (los buffers de FastCGI desbordan a /tmp), y su ETag es el sha256 del
# cuerpo. Sin Accept-Encoding, Nginx no comprime y el ETag llega fuerte.
status=$(curl -s -D "$tmp/headers" -o "$tmp/content.json" -w '%{http_code}' "$base/api/content")
etag=$(tr -d '\r' < "$tmp/headers" | sed -n 's/^[Ee][Tt]ag: //p')
check "$status $(tr -d '\r' < "$tmp/headers" | sed -n 's/^[Cc]ontent-[Tt]ype: //p')" '200 application/json' \
  "/api/content responde 200 en JSON"
check "$etag" "\"$(sha256 < "$tmp/content.json")\"" "el ETag de /api/content es el sha256 del cuerpo completo"
check "$(curl -s -o /dev/null -w '%{http_code}' -H "If-None-Match: $etag" "$base/api/content")" 304 \
  "/api/content responde 304 al ETag que mandó"
# Con gzip, Nginx debilita el ETag (W/"…"): el navegador lo reenvía así y Symfony compara en
# forma débil.
gzip_etag=$(curl -s -D - -o /dev/null -H 'Accept-Encoding: gzip' "$base/api/content" | tr -d '\r' | sed -n 's/^[Ee][Tt]ag: //p')
check "$(curl -s -o /dev/null -w '%{http_code}' -H 'Accept-Encoding: gzip' -H "If-None-Match: $gzip_etag" "$base/api/content")" 304 \
  "con gzip, el ETag débil que reenvía el navegador también da 304"
check "$(curl -s -D - -o /dev/null -H 'Accept-Encoding: gzip' "$base/api/content" | tr -d '\r' | grep -ci '^content-encoding: gzip')" 1 \
  "Nginx comprime /api/content"
```

Corré:

```bash
npm run api:test -- --filter=ContentEndpoint
docker compose up --build -d --wait && docker compose run --rm migrate php artisan content:import
npm run api:smoke; echo "exit=$?"
```

Esperado:

- Pest: las 5 pruebas fallan con 404, porque la ruta no existe.
- El script de humo: los 5 chequeos nuevos dan `FALLO` (404 y sin ETag), con `exit=1`.

`migrate` todavía no importa (eso es la tarea 8), así que el import se corre a mano con
`docker compose run`. Copiá las líneas en el informe.

- [ ] **Paso 2: El controlador**

`api/app/Http/Controllers/ContentController.php`:

```php
<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * GET /api/content (ADR 0004): el documento del último content:import, byte a byte el
 * curriculum.json que generó tools/content/, con su sha256 como ETag. El navegador revalida en
 * cada carga (no-cache) y recibe 304 si no cambió. Con gzip, Nginx debilita el ETag (W/) y
 * Symfony compara en forma débil, así que el 304 vale igual. Sin sesión hasta C3.
 */
final class ContentController
{
    public function __invoke(Request $request): JsonResponse|Response
    {
        $latest = DB::table('content_imports')->orderByDesc('id')->first(['id', 'document_hash']);
        if ($latest === null) {
            return response()->json(['message' => 'Todavía no hay contenido importado: corré php artisan content:import.'], 503);
        }

        $response = new Response('', 200, ['Content-Type' => 'application/json', 'Cache-Control' => 'private, no-cache']);
        $response->setEtag($latest->document_hash);
        // Si el ETag coincide, isNotModified deja el 304 sin cuerpo y el documento no se lee.
        if ($response->isNotModified($request)) {
            return $response;
        }

        return $response->setContent(DB::table('content_imports')->where('id', $latest->id)->value('document'));
    }
}
```

- [ ] **Paso 3: La ruta**

Reemplazá `api/routes/api.php` por:

```php
<?php

use App\Http\Controllers\ContentController;
use Illuminate\Support\Facades\Route;

// Rutas de la API del taller. bootstrap/app.php les antepone /api y el grupo de middleware
// `api`. El health check /api/up lo registra el framework, no este archivo.

// Contenido del taller (C2). Sin sesión hasta C3: el puerto sólo escucha en 127.0.0.1, y C3 pone
// esta ruta detrás de la autenticación.
Route::get('/content', ContentController::class);
```

- [ ] **Paso 4: Verificar**

```bash
npm run api:test 2>&1 | grep -E 'Tests:|FAIL'
docker compose up --build -d --wait && docker compose run --rm migrate php artisan content:import
npm run api:smoke; echo "exit=$?"
npm run api:format:check && git diff --check
```

Esperado:

- Pest: 0 failed, con las 5 pruebas nuevas en verde y `RoutesTest` en verde (la ruta está bajo
  `/api`).
- El script de humo: 15/15 con `exit=0`.
- Pint, limpio.

- [ ] **Paso 5: Commit**

```bash
git add api/app/Http/Controllers/ContentController.php api/routes/api.php api/tests/Content/ContentEndpointTest.php api/scripts/smoke.sh
git commit -m "feat(api): GET /api/content sirve el documento importado con ETag y 304"
```

---

### Tarea 8: `migrate` importa; aceptación contra el oráculo y documentación

**Archivos:**

- Modificar: `compose.yaml` (servicio `migrate`)
- Crear: `qa/api-content-check.ts`
- Modificar: `package.json` (script `api:content:check`)
- Modificar: `README.md`, `AGENTS.md`, `docs/architecture.md`, `qa/AGENTS.md`, `api/AGENTS.md`
- Modificar: `docs/adr/0004-backend-laravel-mysql-contenido-y-progreso.md` (enmienda)
- Modificar: `docs/plans/2026-10-04-backend-hoja-de-ruta.md` («Estado»)

**Interfaces:**

- Consume: todo lo anterior.
- Produce: el criterio de aceptación de C2 como check reproducible:
  `npm run api:content:check` contra el stack vivo.

- [ ] **Paso 1: Check de aceptación que falla**

Creá `qa/api-content-check.ts`:

```ts
// Criterio de aceptación de C2 (ADR 0004): GET /api/content devuelve, byte a byte, el
// build/curriculum.json que tools/content/ genera desde content/ en este árbol. dump-globals
// vuelca lo que los adaptadores publican a partir de ese JSON, así que el oráculo sobre la
// respuesta de la API es el del repo. Requiere el stack de este directorio levantado
// (`docker compose up --build -d --wait`, con las imágenes construidas desde este mismo árbol);
// no forma parte de `npm test`. Uso: npm run api:content:check
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { get, type IncomingHttpHeaders } from 'node:http';
import { join } from 'node:path';

interface Reply {
  status: number;
  headers: IncomingHttpHeaders;
  body: Buffer;
}

// node:http no manda Accept-Encoding: Nginx no comprime y el cuerpo y el ETag llegan tal cual.
function request(url: string, headers: Record<string, string> = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    get(url, { headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () =>
        resolve({
          status: response.statusCode ?? 0,
          headers: response.headers,
          body: Buffer.concat(chunks),
        }),
      );
    }).on('error', reject);
  });
}

const root = join(import.meta.dirname, '..');
execFileSync(process.execPath, [join(root, 'tools', 'content', 'build-curriculum.ts')], {
  stdio: 'inherit',
});
const expected = readFileSync(join(root, 'build', 'curriculum.json'));
const hash = createHash('sha256').update(expected).digest('hex');

// La dirección sale de Compose, como en api/scripts/smoke.sh: respeta TALLER_PORT y el proyecto.
const address = execFileSync('docker', ['compose', 'port', 'taller', '8080'], {
  cwd: root,
  encoding: 'utf8',
}).trim();
const url = `http://${address}/api/content`;

const reply = await request(url);
assert.equal(reply.status, 200, `${url} respondió ${reply.status}`);
assert.ok(
  reply.body.equals(expected),
  `/api/content no es build/curriculum.json (${reply.body.length} contra ${expected.length} bytes): ¿las imágenes se construyeron desde este árbol?`,
);
assert.equal(reply.headers.etag, `"${hash}"`);
const revalidated = await request(url, { 'If-None-Match': `"${hash}"` });
assert.equal(revalidated.status, 304);
console.log(
  `api-content-check: /api/content es build/curriculum.json (sha256 ${hash}); el oráculo dump-globals sobre la API es el del repo. PASS.`,
);
```

En `package.json`, después de `"api:smoke": …`, agregá
`"api:content:check": "node qa/api-content-check.ts"`, con la coma que corresponda.

Con el stack recreado, pero **sin** el import manual de la tarea 7:

```bash
docker compose -p taller-c2 down -v
docker compose up --build -d --wait
npm run api:content:check; echo "exit=$?"
```

Esperado: `AssertionError … respondió 503`, porque `migrate` todavía no importa, y `exit=1`. El
`down -v` borra la base descartable del proyecto `taller-c2`, nunca la del usuario. Copiá la línea
en el informe.

- [ ] **Paso 2: `migrate` importa**

En `compose.yaml`, reemplazá el comentario y el `command` de `migrate` por:

```yaml
  # Aplica las migraciones pendientes, importa el contenido de la imagen y termina; corre en
  # cada `up`. content:import es idempotente: con el mismo documento no escribe nada.
  # --isolated=1 evita dos imports a la vez (lock en la tabla cache) y sale con 1 si el lock está
  # tomado (otro import, o uno cortado hace menos de 5 minutos): mejor un error visible que
  # contenido viejo sin aviso. php espera a que termine bien (service_completed_successfully), y
  # por esa dependencia `up --wait` acepta que salga.
  migrate:
    <<: *laravel-runtime
    command: ['sh', '-c', 'php artisan migrate --force && php artisan content:import --isolated=1']
```

- [ ] **Paso 3: Primer arranque y segundo, en un proyecto descartable**

```bash
TALLER_PORT=8093 docker compose -p taller-c2-arranque up --build -d --wait; echo "up=$?"
docker compose -p taller-c2-arranque ps -a --format '{{.Service}} {{.State}} {{.ExitCode}}'
docker compose -p taller-c2-arranque logs migrate | tail -n 8
COMPOSE_PROJECT_NAME=taller-c2-arranque sh api/scripts/smoke.sh; echo "smoke=$?"
COMPOSE_PROJECT_NAME=taller-c2-arranque npm run api:content:check; echo "check=$?"
TALLER_PORT=8093 docker compose -p taller-c2-arranque up -d --wait; docker compose -p taller-c2-arranque logs migrate | tail -n 2
docker compose -p taller-c2-arranque exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -N taller -e "select count(*) from content_imports"'
docker compose -p taller-c2-arranque down -v --rmi local
docker ps -a --filter name=taller-c2-arranque -q | wc -l; docker volume ls -q --filter name=taller-c2-arranque | wc -l
```

Cada línea nombra el proyecto descartable: con `-p` en las de Compose y con
`COMPOSE_PROJECT_NAME` en el script de humo y en el check, que resuelven el puerto con
`docker compose port`. Así ninguna cae en `taller-c2` si se corren por separado. El `.env` del
worktree aporta los secretos.

Esperado:

- `up=0`; `migrate exited 0`, y `php`, `mysql` y `taller` corriendo.
- El log de `migrate` dice «Importado el contenido sha256 ef8f5715…» y la línea «Filas: …».
- `smoke=0`, con 15/15, y `check=0`.
- El segundo `up` deja en el log «El contenido ya está importado…», y `content_imports` sigue en
  `1`.
- Después del `down`, 0 contenedores y 0 volúmenes.

- [ ] **Paso 4: Documentación**

`README.md`:

- En «Levantar con Docker»:
  - reemplazá «y un servicio que aplica las migraciones y termina» por «y un servicio que aplica
    las migraciones, importa el contenido del currículo a MySQL y termina»;
  - después de «**http://localhost:8080/api/up** responde si arrancó.», agregá «
    **http://localhost:8080/api/content** devuelve el contenido importado.».
- En «Contenido del currículo», después de la primera oración, agregá:

  > `npm run curriculum` también escribe `build/curriculum.meta.json`, con el sha256 del
  > documento y los hashes de cada ejercicio (contenido, corrección e inicio). La imagen de la
  > API genera los dos archivos con el mismo generador. Al arrancar, `content:import` los carga
  > en MySQL sin borrar nada (lo que desaparece queda retirado), y `GET /api/content` devuelve
  > ese mismo `curriculum.json`. Para registrar el commit en cada import:
  > `CONTENT_SOURCE_COMMIT=$(git rev-parse HEAD) docker compose up --build -d --wait`.

- En la lista de comandos, después de la línea de `npm run api:smoke`, agregá:

  ```sh
  npm run api:content:check # con el stack levantado: /api/content es build/curriculum.json
  ```

`AGENTS.md`: en el párrafo que empieza «`api/` es la API Laravel del ADR 0004», agregá al final
«`content:import` carga ahí el `curriculum.json` de `tools/content/`, y `GET /api/content` lo
devuelve.», y reacomodá el párrafo al ancho del archivo.

`docs/architecture.md`:

- en la fila «Catálogos de contenido (publicados en `window.*`)», agregá al final de la segunda
  celda «; `build/curriculum.meta.json` (hashes) para `content:import`»;
- después de la fila «API Laravel del ADR 0004…», agregá:

  ```markdown
  | Contenido en MySQL (ADR 0004, C2) | `api/app/Content/` (lectura y validación de `curriculum.json`, filas, import y consistencia), `content:import` (`api/app/Console/Commands/ImportContent.php`) y `GET /api/content` (`api/app/Http/Controllers/ContentController.php`); la etapa `curriculum` de `api/Dockerfile` genera los archivos |
  ```

`qa/AGENTS.md`: reemplazá la fila de la API por:

```markdown
| API Laravel (`api/`) | `npm run api:test` y `npm run api:format:check`; con el stack levantado, `npm run api:smoke` y `npm run api:content:check` (la respuesta de `/api/content` es `build/curriculum.json`). No forman parte de `npm test` |
```

`api/AGENTS.md`:

- En **Rutas**, agregá: «`/api/content` responde sin sesión hasta C3 (el puerto sólo escucha en
  `127.0.0.1`).»
- Agregá una viñeta **Contenido** antes de **Pruebas**:

  ```markdown
  - **Contenido** (C2):
    - `content:import` lee `config('content.path')`. En la imagen es `resources/content`, que
      genera la etapa `curriculum` de `api/Dockerfile`: para otro contenido, reconstruí la imagen.
    - Nunca `DELETE` ni `TRUNCATE`: lo que falta queda `deprecated`, con `retired_at`.
    - Los registros van en `payload` `LONGTEXT`, nunca en columnas `json()`, porque MySQL
      reordena las claves.
    - Los upserts van con el query builder (`use_upsert_alias`), nunca con `Model::upsert`.
    - La clave natural de cada tabla está en `App\Content\ContentTables`.
    - `GET /api/content` sirve el documento del último import, y el import verifica que las filas
      activas coincidan con él (`ContentConsistency`).
  ```

- En **Pruebas**, agregá: «Las de `content:import` y `/api/content` van en `tests/Content`,
  con `DatabaseTruncation`, para que el import corra con transacciones reales.
  `Tests\Support\ContentFixture` edita una copia del contenido de la imagen.»

`docs/adr/0004-backend-laravel-mysql-contenido-y-progreso.md`:

- debajo de la línea «- Revisada el mismo día: …», agregá
  «- Enmendada el 2026-10-04 por C2 (ver «Enmienda de C2»)»;
- antes de `## Fuentes`, agregá:

  ```markdown
  ## Enmienda de C2 (2026-10-04)

  - `GET /api/content` sirve el documento del último import (`content_imports.document`), byte a
    byte el `curriculum.json` que generó `tools/content/`.
    - Las tablas son el índice relacional: claves foráneas del progreso en D1, conteos y
      consultas.
    - El import verifica que sus filas activas coincidan con el documento.
    - Reconstruir la respuesta desde las tablas obligaría a repetir en PHP el orden de claves de
      cada catálogo, y el oráculo depende de ese orden.
  - Los textos, el `starter` y la `solution` van en `payload`: el registro entero como texto
    JSON (`LONGTEXT`), con el orden de claves del documento.
    - Una columna `JSON` de MySQL reordena las claves.
    - Las columnas propias siguen el criterio de modelado, más `title`.
    - `JSON_EXTRACT` igual consulta el texto.
  - `tools/content/` escribe `build/curriculum.meta.json`, con el sha256 del documento y los
    tres hashes de cada ejercicio. `content:import` rechaza un meta de otro build.
  - Los pasos de taller se identifican por posición hasta que D1 les dé IDs estables.
  - El commit de Git se registra sólo si la imagen se construye con `CONTENT_SOURCE_COMMIT`,
    porque el contexto de Docker no trae `.git`.
  ```

`docs/plans/2026-10-04-backend-hoja-de-ruta.md`: en «Estado», agregá después de la línea de A1:

```markdown
- **C2** (2026-10-04): implementado en `feat/c2-contenido-mysql`. `content:import` carga el
  contenido en MySQL sin borrar y `GET /api/content` devuelve byte a byte `build/curriculum.json`,
  con ETag y 304; el oráculo `dump-globals` no cambió.
```

- [ ] **Paso 5: Verificación final**

```bash
npm test 2>&1 | tail -n 1
node tools/content/dump-globals.ts . | sha256sum
npm run lint 2>&1 | grep -E 'problems'; npm run format:check && git diff --check
npm run api:test 2>&1 | grep -E 'Tests:|FAIL'; npm run api:format:check
docker compose up --build -d --wait && npm run api:smoke && npm run api:content:check
docker compose config --quiet && git status --short content/ 'qa/*-validation.json' | wc -l
```

Esperado:

- `30 checks passed.`;
- el oráculo da `cd1f9e62…5745`;
- lint, 0 errores y no más de 35 avisos;
- Pest: 0 failed, con las suites `Feature` y `Content` juntas;
- el script de humo, 15/15, y `api-content-check … PASS.`;
- `content/` y los `qa/*-validation.json` sin cambios (`0`).

- [ ] **Paso 6: Commit**

```bash
git add compose.yaml qa/api-content-check.ts package.json README.md AGENTS.md docs/architecture.md qa/AGENTS.md api/AGENTS.md docs/adr/0004-backend-laravel-mysql-contenido-y-progreso.md docs/plans/2026-10-04-backend-hoja-de-ruta.md
git commit -m "feat(api): migrate importa el contenido; aceptación contra el oráculo y documentación de C2"
```
