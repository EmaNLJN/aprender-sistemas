# AGENTS.md — API Laravel

API del ADR 0004 (`docs/adr/0004-backend-laravel-mysql-contenido-y-progreso.md`): Laravel 13
API-only sobre PHP-FPM 8.5 y MySQL 9.7, en Docker. El host no tiene PHP ni Composer: todo corre
en contenedores y `vendor/` sólo existe dentro de las imágenes.

- **Comandos:**
  - `npm run api:test`: Pest contra `mysql-test`. Para filtrar,
    `npm run api:test -- --filter=Nombre`.
  - `npm run api:test:down`: apaga la base de pruebas y borra la red `testing` del proyecto,
    sin tocar el stack principal.
  - `npm run api:composer:validate`: `composer validate --strict` con la misma imagen de Composer que fija
    el `Dockerfile`, sin red: `composer.json` válido y `composer.lock` al día.
  - `npm run api:format:check`: Pint.
  - `npm run api:analyse`: PHPStan con Larastan, nivel 9 desde C6 (`phpstan.neon`), sin baseline ni `ignoreErrors`, sobre `app`, `config`,
    `database`, `routes` y `bootstrap/app.php`. El nivel 10, el máximo, es deuda con su propio PR: el
    2026-10-29 daba 136 errores, casi todos valores `mixed` sin acotar.
  - La CI corre los tres en el job `api`, antes de Pest; `make api-check` los corre local.
  - `npm run api:smoke`: con `docker compose up --build -d --wait` corriendo.
  - `npm run api:runs:check`: con el stack corriendo, ejecuciones reales contra el ejecutor (los doce
    casos de B2, las cuotas, la cola llena y el log). Crea y borra sus cuentas, y tarda unos minutos
    porque C3a acepta como mucho diez invitaciones por minuto desde una misma red.
  - `npm run api:audit`: con el stack corriendo, la auditoría del currículo (B3): levanta
    `executor-audit`, corre `php artisan curriculum:audit` en un contenedor `audit`, apaga la
    instancia y deja `qa/curriculum-audit/report.json`, `report.txt` y `summary.md`.
    `-- --language=go`, `-- --exercise=rust-63` (repetible), `-- --concurrency=1..8` y
    `-- --runtime=runc` (desarrollo, no es de registro). Tarda unos minutos. Desde C4, en producción,
    se corre fuera de hora: la instancia propia no ocupa lugares del servicio, pero comparte CPU y el
    daemon de Docker.
  - `npm run api:sync:check`: con el stack corriendo, la sincronización del progreso de punta a
    punta (dos clientes de una cuenta que convergen, los reenvíos, la poda, la época y los límites)
    y la medición de SC-010. Crea y borra sus cuentas, y tarda unos minutos por el mismo límite.
  - `sh backend/api/scripts/check-admin-lifecycle.sh`: con el stack corriendo, la administración y el
    ciclo de vida de punta a punta (un admin invita y lista; un estudiante exporta y borra su cuenta,
    y la purga la quita en menos de tres minutos). Crea y borra sus cuentas.
  - `npm run api:import:check`: con el stack corriendo, la importación del progreso v1 de punta a
    punta (las tres copias del fixture, la repetida, «Borrar todo» y la restauración, y el 413 de
    Nginx) y la medición de la importación más grande. Crea y borra su cuenta.
  - `sh backend/api/scripts/check-mail.sh`: con el stack corriendo, el correo de punta a punta. Con
    Mailpit recorre los correos y sus links; sin él (`MAIL_REQUIRED=false`), las marcas y los registros,
    y con `CHECK_MAIL_EXPECT=failed`, un proveedor caído. Crea y borra sus cuentas.
  - `npm run api:stats:bench`: la medición de las estadísticas con alumnos sintéticos (C5), en su propio
    MySQL. Va con las opciones de `stats:synthesize` (`-- --per-day=7500`).
  - Ninguno forma parte de `npm test`.
  - En un worktree, cada comando de Docker (`docker compose …`, `npm run api:*`) lleva su propio
    `COMPOSE_PROJECT_NAME=<nombre-del-worktree>` en la misma línea: sin él, Compose usa el proyecto
    por omisión, que es el stack del usuario.
- **Dependencias:** se agregan con `composer:2.10` y `--no-install`, para que sólo cambien
  `composer.json` y `composer.lock`:
  `docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/backend/api":/app -w /app composer:2.10 require --no-install --no-scripts 'vendor/paquete:^1.0'`.
  Cada descarga necesita permiso del usuario.
- **Arreglos:** se transforman con Collections (`collect()`) o con los helpers `Arr::` de
  Laravel, no encadenando `array_map`, `array_filter`, `array_values` o `array_column`. En los
  bordes entran y salen arreglos: con `->all()`, y una lista filtrada lleva antes `->values()`.
  `PublishedJson` y el query builder reciben siempre arreglos, nunca una Collection.
- **Rutas:** van en `routes/api.php` y, por característica, en `routes/api/<característica>.php`
  (registrado en `bootstrap/app.php`), con prefijo `/api`. Sin rutas web. No se usa Sanctum ni
  Fortify: nunca corras `php artisan install:api`; la sesión se monta a mano en `bootstrap/app.php`.
- **Configuración:**
  - Viene del entorno que define `docker/compose.yaml` (ancla `x-laravel-env`).
  - Los secretos vienen del `.env` de la raíz (`sh backend/api/scripts/init-env.sh`).
  - `env()` va sólo dentro de `config/`: con `config:cache`, devuelve `null` en el resto.
- **MySQL:**
  - Los textos usan la colación de la conexión, `utf8mb4_es_0900_ai_ci`.
  - Los IDs de contenido van en `ascii_bin`, por columna, en cada migración.
  - Sin SQLite, ni en pruebas.
- **Contenido (C2):**
  - `app/Content/` arma las 20 porciones (las 19 del contenido, con las dos de Esenciales, y `harness`, la plantilla de `content/harness/`) desde las tablas con los bytes que fija el generador (`PublishedJson`): la respuesta es ese texto, nunca `response()->json()` ni un `JsonResource`. Las huellas las calcula sólo `tools/content`; PHP las guarda y las compara.
  - `content:import` corre en el servicio `migrate` (`docker/migrate.sh`, el único backoff), toma el candado `GET_LOCK` y se auto-chequea en cada corrida.
  - Para desplegar, desde la raíz, `sh backend/api/scripts/deploy.sh`: corre `migrate` con la imagen nueva antes de reemplazar `php`, así un fallo deja sirviendo al anterior (FR-034). `docker compose up --build` no lo garantiza, y `sh backend/api/scripts/deploy-check.sh` lo prueba contra el stack.
  - Las tablas se escriben a mano en un único `CREATE TABLE` por migración, con el DDL de `specs/001-c2-contenido-mysql/data-model.md`.
  - Cada registro del contenido es una clase `readonly` de `app/Content/Record/` (C6), con `fromDocument`, `fromRow`, `toRow()` y `toPublished()`. En los bordes siguen los arreglos: el query builder recibe filas y `PublishedJson` recibe lo que da `toPublished()`, nunca un registro.
- **Identidad y acceso (C3a):** contratos en `specs/004-c3-identidad-acceso/contracts/`.
  - Una ruta protegida usa el grupo `account` (cuenta activa, `auth:web` y cuenta esperada); suma el
    alias `verified` donde el email deba estar verificado. Una característica nueva trae su propio
    `routes/api/<característica>.php`.
  - Todo error de la API sale de `ApiError::of(ApiCode::…)`, con `{message, code}`; un caso nuevo
    se agrega como `case` de `ApiCode` (con su estado y su mensaje en `lang/es/api.php`), no con
    `response()->json()`.
  - Toda contraseña entra como `PlainPassword::of($raw)` (normaliza a NFC) y se hashea, verifica o
    cambia sólo con `AccountPasswords`: nunca `Hash::` ni `bcrypt()` sobre texto crudo.
  - Los límites por email del ingreso y del restablecimiento, y el bloqueo por cuenta, llevan la clave de
    `EmailIdentity::keyOf`: el email como lo compara la colación de `users.email`, exista o no la cuenta. Ni el
    texto (parte el contador) ni el id de la cuenta (revela qué emails tienen una).
  - Los comandos corren con `docker compose exec php php artisan …`: `taller:invite {email} {--role=student}`
    da de alta, `taller:password-reset-link {email}` recupera, y `taller:check-transactions` aborta el
    despliegue desde `docker/migrate.sh`.
  - El rol y el estado de una cuenta se cambian por `/api/admin` (C3b), que pasa siempre por
    `AccountChanges`.
  - **Cada servicio entra a MySQL con su usuario (C4):** `php` y `scheduler`, con `taller_app`;
    `worker-runs`, con `taller_runs`; `worker-mail`, con `taller_mail`; `migrate`, con `taller_migrate`, el
    único con DDL; `audit`, con `taller_audit`; y el respaldo, con `taller_backup`. `x-laravel-base-env` no
    fija usuario.
  - `docker/mysql/db-grants.sql` es el único lugar de usuarios y privilegios de MySQL, en dos fases
    (`-- @phase users` y `-- @phase tables`) que aplica `docker/mysql/apply-grants.sh`. En cada arranque,
    `grants-users` crea las cuentas antes de `migrate` y `grants` da los permisos por tabla después;
    `docker compose --profile ops run --rm db-grants` corre las dos, y `deploy.sh` lo ejecuta.
  - Una tabla nueva, o una operación nueva sobre una que ya existe, va en el mismo cambio a
    `db-grants.sql` y a la matriz `qa/fixtures/mysql-roles.json`: lo comprueba `npm run api:grants:check`.
    Sin eso, el servicio recibe un 1142 en producción y la suite de Pest, que entra como root, no lo ve.
- **Ejecuciones (B2):** contratos en `specs/005-b2-api-ejecuciones/contracts/`.
  - `app/Runs/` se reparte en `Admission` (las cuotas y el tope de la cola), `Program` (el programa
    con la plantilla), `Evidence` (lee la salida del sandbox y clasifica), `Execution` (el cliente del
    ejecutor, el reclamo, el cierre, el barrido y la poda) y `Record` (las filas). `app/Progress/`
    tiene la cabecera de progreso de la cuenta.
  - `Program` y `Evidence` son puros: no tocan la base, la cola, HTTP, el log ni la caché
    (`PurityTest`, FR-038).
  - `AccountLock` es la única forma de bloquear la cabecera de una cuenta (`progress_heads`): la
    admisión y el cierre la toman, y lo que sume D1 también.
  - `RunLog` es la única puerta al log de las ejecuciones (`LogArchTest`). El código del alumno nunca
    va a un log ni al mensaje de una excepción.
  - El trabajo es `ExecuteRun`: un solo intento (`#[Tries(1)]`, sin `release()`), 120 s, en la
    conexión `runs` (una cola de base de datos con `retry_after` de 140 s). `queue:work` necesita
    PCNTL para cortar a tiempo, y la imagen lo trae. Su cuerpo es el puerto `RunProcessor`, que
    `AppServiceProvider` liga a `RunExecution` y las pruebas reemplazan.
  - La cadena de plazos (el pedido al ejecutor, 100 s; el trabajo, 120 s; `retry_after`, 140 s) la
    fijan `TimeoutChainTest` y `qa/compose-runs-check.ts`. Un plazo nuevo se suma en orden.
  - El `scheduler` corre `runs:sweep` cada minuto y `runs:prune` cada hora.
  - Los casos de la plantilla (`qa/fixtures/shared/harness-cases.json`) los corren
    `qa/content-harness-check.ts` y `HarnessFixtureTest`: el `Dockerfile` copia esa carpeta a
    `tests/Fixtures/shared`.
- **Auditoría del currículo (B3):** contratos en `specs/020-b3-auditoria-curriculo/contracts/`.
  - `app/Audit/` reutiliza `ProgramComposer`, `ResultClassifier` y `ExecutorClient` sin cambiarlos.
  - No escribe en la base ni en una cola (`AuditArchTest`).
  - Corre una auditoría a la vez: toma el `GET_LOCK` `:curriculum-audit`.
  - La compuerta: todo PR que toca la superficie de `qa/lib/audit-surface.ts` lleva el resumen de
    una corrida completa con runsc en verde sobre su último commit con el árbol limpio, y el check
    `audit-summary` lo comprueba.
  - Un hallazgo es un bug de contenido (`.specify/bugs/`, extensión `bug`) que se corrige en
    `content/`.
- **Progreso (D1a):** contratos en `specs/007-d1-progreso-sincronizacion/contracts/` (`http.md` y
  `merge-rules.md`).
  - `app/Progress/` se reparte en `Operations` (los dieciséis tipos, la decodificación, el hash
    canónico y el puerto `OperationProcessor`, que `AppServiceProvider` liga a
    `DatabaseOperationProcessor`), `Merge` (las formas del SQL y `OperationWriter`), `Snapshot`
    (`ProgressSnapshotReader`: la foto y el delta de `GET /api/progress` y de `changes`) y `Sync`
    (`SyncService`, `ClockCorrection` y el registro de UUID en `sync_operations`).
  - `AccountLock` sigue siendo la única puerta de la cabecera: `SyncService` aplica cada lote dentro
    de su candado y sube la revisión a lo sumo una vez.
  - Toda escritura de progreso es un `INSERT … ON DUPLICATE KEY UPDATE` que mira primero la guarda de
    la revisión y compara los textos con `CAST(… AS BINARY)`, porque la colación de la conexión no
    distingue mayúsculas ni acentos.
  - `/api/sync` queda fuera de `TrimStrings` y de `ConvertEmptyStringsToNull` (`bootstrap/app.php`):
    un texto llega como lo escribió el alumno, con sus espacios y la cadena vacía.
  - El fixture de fusión (`qa/fixtures/shared/merge-cases.json`, con su sha256) es el contrato común
    del servidor y del módulo de TypeScript (`frontend/src/features/progress-sync/model/`): no se
    regenera ni se edita para que algo pase. `MergeFixtureTest` corre sus casos contra MySQL real.
  - Ningún registro lleva texto del alumno: ni las reflexiones, ni los borradores, ni las notas.
  - El `scheduler` poda `sync_operations` cada hora (`progress:prune-sync-operations`), con la
    retención de `config/progress.php`.
- **Administración y ciclo de vida (C3b):** contratos en `specs/010-c3b-admin-ciclo-de-vida/contracts/`.
  - Las rutas de `/api/admin` usan el grupo `admin` de `bootstrap/app.php`, y ninguna usa el binding
    implícito de modelos: el destino se busca después de comprobar el rol, así que un estudiante
    recibe 403 también con un id que no existe.
  - Cada `throttle` corre donde la ruta lo declara: la lista de prioridad de `bootstrap/app.php` es
    la de Laravel sin `ThrottleRequests` (`ThrottleOrderTest`). Así un pedido sin la contraseña
    confirmada no gasta el cupo de `throttle:export`.
  - `role` y `status` los cambia sólo `AccountChanges`, con la guardia del último admin.
  - `UserData` (`UserTables`, `UserPurge` y `UserExport`) sabe qué tablas guardan datos de una cuenta.
    **Toda tabla nueva con `user_id` se declara en `UserTables` y en `Tests\Support\PopulatedAccount`**:
    si no, fallan las pruebas de cobertura de la purga y de la exportación.
  - La exportación (`UserExport`, formato `taller-export-2`) junta `account`, `progress` (la foto de
    D1a, que lee `ProgressSection`), `attempts` e `imports` (las importaciones de D1b, que lee
    `ImportsSection` de a una fila). Una sección nueva se registra ahí; quitar o renombrar una clave
    cambia el `format`.
  - `PurgeUserData` borra una cuenta por lotes en la cola `default` y la anota en el libro
    `account_deletions`. `taller:resume-purges` vuelve a pedir las que quedaron en `deleting`, y
    `taller:reapply-deletions` reaplica una copia del libro sobre una base restaurada; hace un
    `ALTER TABLE`, así que corre con el servicio `migrate`, no con `php`.
  - El `scheduler` suma el `queue:work` de la cola `default` (la cola `runs` es de `worker-runs`), la
    poda de `failed_jobs`, la de `account_deletions` y el barrido de las purgas.
  - Las carreras se prueban en la suite `Concurrency`, con `Tests\Support\Parallel`.
  - Sin correo (modo sólo link), lo que pediría uno responde 503 `mail_unavailable`.
- **Correo (C3c):** contratos en `specs/011-c3c-correo/contracts/`.
  - Todo correo es un `SendMail` cifrado en la cola `mail` (`mail_jobs`), y lo encola sólo
    `Mailbox::queue`, después del COMMIT. Sin correo no encola nada. Sólo `SendMail` usa el `Mailer`
    (`MailArchTest`): nada de `Mail::`, notificaciones ni el evento `Registered`.
  - `worker-mail` es el único proceso que habla con el proveedor, con el usuario `taller_mail`: no usa
    Eloquent sobre `invitations`, sólo `DB::table` con las columnas que permite `db-grants.sql`
    (`MailUserPrivilegesTest`). Una tabla o columna nueva que el worker toque va en esa matriz.
  - Ningún registro, excepción ni fila en claro lleva una dirección, un nombre, un link o un token. Un
    fallo de envío sale como `MailNotSent`, sin la excepción original; los registros son de `MailLog`,
    con el HMAC del destinatario.
  - La cadena de plazos (SMTP, 20 s; el trabajo, 60 s; `retry_after`, 120 s; `stop_grace_period`,
    150 s) la fijan `MailTimeoutChainTest` y `qa/compose-mail-check.ts`.
  - Para probar el «después del COMMIT», los reintentos o el worker, usá la cola `database` real con
    `Tests\Support\MailWorld`: `Queue::fake()` no mira la transacción.
  - Todo cupo por clave (correos del admin, verificaciones, recuperaciones y avisos de contraseña) es de
    `App\Support\Quota` (`take`, `release` y `availableIn`), sobre la caché: sus pruebas usan
    `Tests\Feature\Limits\DatabaseDrivers` o `Browser::useDatabaseDrivers()`.
  - Un correo a una dirección sin confirmar no lleva el nombre: se saluda con `User::confirmedName()`.
  - Las invitaciones por email se borran con una cuenta sólo si ella tenía el email verificado, y un admin
    sin verificar no cuenta para la guardia del último admin.
  - El registro abierto (`REGISTRATION_OPEN`) está apagado por omisión y responde 404.
  - `taller:change-email {actual} {nuevo}` es el único camino para cambiar un email;
    `taller:prune-unverified`, cada hora, borra las cuentas que nadie verificó en 7 días.
- **Progreso: importación y reset (D1b):** contratos en `specs/007-d1-progreso-sincronizacion/contracts/`
  (`http-d1b.md` e `import-fixture.md`).
  - `app/Progress/Import/` decodifica la copia v1 afuera del candado (`LegacyDecoder`, con los tipos
    de `Legacy/` y los datos de contenido de `ImportContent`) y la escribe adentro (`ImportService`).
    La escritura pasa por el puerto `LegacyWriter`, que `AppServiceProvider` liga a
    `DatabaseLegacyWriter`; el libro `progress_imports` es de `ImportLedger`, y el informe, de
    `ImportReport` con `ImportConflicts`.
  - `app/Progress/Reset/ProgressReset` borra las tablas de estado (`ProgressTables::STATE`) y sube la
    época dentro de `AccountLock`. Después del COMMIT cancela las ejecuciones activas
    (`ActiveRuns::cancelAllOf`).
  - La importación escribe con el SQL de D1a (`UpsertSql`) y el reloj nulo, así que nunca pisa lo
    sincronizado, que siempre tiene reloj. Una copia repetida (la misma `importId`, o el mismo crudo
    en la época) responde 200 sin escribir.
  - Pide confirmación (409 `import_needs_confirmation`) después de un «Borrar todo», si la cuenta ya
    importó otra copia o si otra cuenta importó esta.
  - `/api/progress/import` queda fuera de `TrimStrings` y de `ConvertEmptyStringsToNull`, como
    `/api/sync`. Nginx le abre 24 MiB (`location = /api/progress/import`) y PHP, `post_max_size = 24M`.
  - Ningún registro lleva el crudo, un texto ni un valor: `progress.import.applied`, `.repeated` y
    `progress.reset` llevan ids, conteos, la duración y la memoria pico. Un error de escritura sale
    como `ImportWriteFailed`, sin el SQL ni sus valores.
  - El fixture `qa/fixtures/shared/import-cases.json` (con su sha256) es el contrato de la
    importación: no se regenera ni se edita para que algo pase. Lo valida `import-cases-check` en
    `npm test`, y `ImportLosslessTest` lo corre con el contenido real.
  - El `scheduler` borra el crudo de `progress_imports` a los 90 días y deja la fila
    (`progress:prune-import-payloads`, cada hora).
  - `progress_imports` (exportada en `imports`, purgada por lotes) y `campaign_seals` (en la foto)
    están declaradas en `UserTables` y en `Tests\Support\PopulatedAccount`, como toda tabla con
    `user_id` (R39).
- **Estadísticas del admin (C5):** contrato en `specs/025-c5-estadisticas/contracts/http.md`.
  - `app/Stats/` es de sólo lectura y llega a MySQL sólo por `StatsRows`, que exige `SELECT`, le agrega la pista
    `MAX_EXECUTION_TIME` (`STATS_MAX_EXECUTION_MS`) y convierte el error 3024 en un 503 `stats_timeout`.
    `StatsArchTest` prohíbe usar `DB` fuera de `StatsRows`, leer el reloj de MySQL, tomar candados y nombrar las tablas y
    columnas de texto del alumno: un instante es siempre un parámetro tomado de `Instant::now()`.
  - La población de los agregados es `StatsSql::POPULATION` (rol vigente `student`, estado `active` o `disabled`), y un
    intento cuenta con la columna `counted` de B2 (`StatsSql::ATTEMPT_COUNTS`).
  - Los períodos se cortan en PHP, en la zona `STATS_TIMEZONE` (`Period`), y se cruzan con `JSON_TABLE` (`StatsSql::BUCKETS`):
    la consulta filtra primero por el período completo, para leer cada tabla una vez, y PHP completa los intervalos en cero.
  - Sólo el resumen y el contenido usan la caché (`StatsCache`: 10 minutos, sólo arreglos). Nada que identifique a una
    cuenta se guarda, así que una supresión se ve en el pedido siguiente.
  - Mirar una cuenta (el detalle, la ficha o las ejecuciones filtradas por ella) deja `admin.student_viewed` en el log.
  - Una ruta nueva de `/api/admin` suma su escenario a `NoStudentTextsTest` y su línea a `AdminAccessMatrixTest`. Una
    columna nueva con texto del alumno se suma a las claves prohibidas de esa matriz y a `STATS_FORBIDDEN_WORDS`.
  - `stats:synthesize` y `stats:measure` viajan en la imagen y corren sólo contra `mysql-bench/taller_stats_bench`:
    `sh backend/api/scripts/stats-bench.sh` (perfil `stats-bench`), con el permiso de disco y de tiempo del usuario.
    Al terminar, `sh backend/api/scripts/stats-bench-down.sh` (`npm run api:stats:bench:down`) borra sólo la medición.
- **Pruebas:**
  - `RefreshDatabase` es el default (`tests/Pest.php`). `DatabaseTruncation` queda para el
    código que hace `TRUNCATE` o abre sus propias transacciones.
  - `phpunit.xml` impone la base de pruebas con `<env force="true">` y `<server>`, porque
    Laravel lee primero `$_SERVER`. Cada variable nueva que apunte a la base va con las dos.
  - `tests/TestCase.php` corta antes de tocar una base que no sea `mysql-test`/`taller_test*`,
    con la conexión efectiva (DB_URL, socket y hosts de lectura o escritura incluidos) y antes de las bases de cada proceso
    en paralelo.
  - Las pruebas que dependen de una sesión usan `Tests\Support\Browser` (cookies, CSRF y cuenta
    esperada); con `Browser::useDatabaseDrivers()` la sesión y la caché van a la base, como en
    producción.
  - La suite corre con `memory_limit` de 512 MB (`phpunit.xml`): con 979 pruebas el pico fue de 127 MB,
    por acumulación entre pruebas. Si se queda sin memoria, medí el pico (`memory_get_peak_usage`)
    por suite antes de subir el límite, para distinguir una fuga del crecimiento de la suite.
  - Cuatro suites: `tests/Unit` (PHP puro, sin aplicación), `tests/Feature` (`RefreshDatabase`),
    `tests/Content` (`DatabaseTruncation`: el import, HTTP y el DDL confirman sus propias
    transacciones) y `tests/Concurrency` (`DatabaseTruncation`: varios procesos confirman a la vez,
    con `Tests\Support\Parallel`, que necesita PCNTL).
- **Contenedores:** `php` y `migrate` corren como `www-data` y con disco de sólo lectura. Lo
  que necesite escribir va a un tmpfs declarado en `docker/compose.yaml`.
