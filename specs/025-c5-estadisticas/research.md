# Research: C5 · Estadísticas del admin

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Fecha**: 2026-10-28

Las decisiones técnicas del plan, con sus alternativas, la tabla de Context7 y lo que se leyó del código. Se planificó sobre `master` en `24ba9d3d` (la base del worktree), no sobre `431c9d90`: C5 es sólo backend, y F4 y el tope del HTML (#76 y #77) no lo tocan. Todo el PHP y el SQL del plan son **referencia sin ejecutar**: esta tarea no tuvo PHP, MySQL ni Docker.

## Decisiones del usuario (2026-10-28)

El usuario respondió las tres decisiones del plan con la opción recomendada:

| # | Decisión | Dónde |
| --- | --- | --- |
| D1 | **La escala de la medición.** Completa (5 000 alumnos, 730 días y 30 000 intentos por día) si el disco lo permite; si no, `--per-day=7500`, extrapolando. En los dos casos, el usuario da el permiso de disco y de tiempo antes de cargar | R8; plan T017 |
| D2 | **`stats:synthesize` y `stats:measure` quedan en la imagen,** con la guarda de la conexión efectiva (`BenchDatabase::ensure()`) | R8; plan T015 y T016 |
| D3 | **La ficha de una cuenta en supresión devuelve `usage: null`,** como el resto de la ficha de C3b, y no un 404 | R5; plan T010 |

## Decisiones

### R1. Un solo portón a la base: `StatsRows`, con la pista `MAX_EXECUTION_TIME`

- **Decisión:** todo el SQL de C5 es texto crudo que pasa por `App\Stats\StatsRows::select()`. El portón exige que la sentencia empiece por `select`, le agrega la pista `/*+ MAX_EXECUTION_TIME(n) */` después de esa palabra y convierte el error 3024 de MySQL en `App\Http\StatsTimeout` (503 `stats_timeout` con `Retry-After`). Una prueba de arquitectura prohíbe que el resto de `App\Stats` use `DB` o el constructor de consultas (FR-036 por construcción).
- **Por qué:** la pista vale sólo para un `SELECT` y debe ir después del primer `SELECT` (manual de MySQL, «Optimizer Hints»). Con un portón, cada consulta la lleva sin repetirla, y el estilo coincide con el de B2 (`QuotaPolicy`, `RunReader`), que escribe SQL crudo con `DB::select`.
- **Alternativas descartadas:**
  - `SET SESSION max_execution_time` en un middleware. Cubre también las consultas del constructor, pero deja estado en la conexión: en las pruebas, `RefreshDatabase` comparte la conexión entre pruebas y hay que restaurarla siempre. Además, el pipeline del router convierte la excepción en respuesta antes de que el middleware la vea.
  - El constructor de consultas con `selectRaw('/*+ … */ …')`. La paginación de Laravel arma su propio `count(*)` sin la pista.
- **Excepciones (FR-036):** dos lecturas por clave que C5 reutiliza y no escribe: la cuenta por su id (`UserDirectory::find`) y `QuotaPolicy::usage` de B2, acotada por `runs_user_id_created_at_index` a 24 horas.

### R2. Los períodos se cortan en PHP y se cruzan con `JSON_TABLE`

- **Decisión:** `Period` calcula en PHP los cortes de cada intervalo en la zona del taller (medianoche local de cada día, lunes de cada semana, día 1 de cada mes) y los pasa en UTC como un arreglo JSON. La consulta los convierte en filas con `JSON_TABLE(?, '$[*]' COLUMNS (… ERROR ON EMPTY ERROR ON ERROR))` y hace un `JOIN` por rango. Cada intervalo aparece aunque esté vacío, y `count(distinct …)` es exacto por intervalo.
- **Por qué:** es exacto en cualquier zona, también con cambio de horario, y no depende de las tablas de zonas horarias de MySQL (`CONVERT_TZ` con nombres necesita `mysql_tzinfo_to_sql`, que nadie garantiza en los volúmenes existentes). `ERROR ON ERROR` hace que un corte mal formado falle en lugar de volverse `NULL`, que por omisión daría cero filas en silencio (manual, `JSON_TABLE`).
- **Alternativas descartadas:**
  - `date(convert_tz(…, 'America/Argentina/Buenos_Aires'))`: depende de las tablas de zonas.
  - Un desfase fijo (`- interval 3 hour`): vale hoy para Buenos Aires y se rompe con una zona que cambie de hora.
  - Agrupar por hora en SQL y cortar en PHP: no permite contar alumnos distintos por día.
- **Una lectura por tabla (revisión de la implementación):** las series filtran primero por el período completo y recién después cruzan con los intervalos (`join`), así que un intervalo vacío no vuelve de MySQL y se completa en PHP con ceros. Los intervalos van en una tabla derivada con `limit`, que MySQL no puede fusionar: la materializa una vez y la une por hash. Con el `left join` desde los intervalos, la tabla se releía una vez por intervalo. `BucketReadsTest` lo mide con `Handler_read%`.

### R3. Las rutas por cuenta no usan caché; los agregados, 10 minutos

- **Decisión:** `StatsCache::remember()` guarda en el store por omisión (`database`) sólo el resumen y las estadísticas del contenido, con la clave `stats:v1:<vista>:<sha256 de los parámetros>`. Guarda arreglos y nunca objetos, porque `cache.serializable_classes` vale `false` (Laravel 13). La lista de alumnos, el detalle, la ficha, la cola y las ejecuciones se calculan en cada pedido (FR-034 y FR-035).
- **Por qué:** así la caché nunca guarda un dato de una cuenta. Una supresión se ve en el pedido siguiente en todo lo que identifica a alguien, y en los agregados, como mucho 10 minutos después.

### R4. La lista de ejecuciones se ordena por id

- **Decisión:** `GET /api/admin/runs` ordena por `runs.id desc` y pagina con un cursor que es el último id (`id < ?`). El id es un UUIDv7, que ordena por la hora de aceptación (B2 lo genera con `Str::uuid7(time: $now)`).
- **Por qué:** usa la clave primaria, porque `runs` no tiene índice por `created_at` (ADR 0006, crítica del DBA: la poda va por rango de PK). Además, un cursor por un valor único no repite ni saltea filas cuando dos ejecuciones comparten el milisegundo.
- **Alternativa descartada:** `cursorPaginate` de Laravel sobre `(created_at, id)`. No lleva la pista, ordena con un filesort y su cursor cifrado no suma nada.
- La spec se ajustó en FR-032 (commit `968ad612`).

### R5. Los datos de la ficha de C3b se conservan; `usage` es aditivo

- **Decisión:** `GET /api/admin/users/{user}` agrega la clave `usage` al final de `AdminUser` y responde como hoy para una cuenta en `deleting`, con `usage: null`. Cada respuesta con éxito deja la línea `admin.student_viewed` con `view: summary`.
- **Por qué:** C3b ya entregó ese comportamiento, y `UsersListTest` filtra por `deleting`. Cambiarlo a 404 rompería un contrato que nadie pidió cambiar. La spec se corrigió en FR-017, FR-031 y SC-004 (commit `968ad612`), y el usuario lo confirmó el 2026-10-28 (D3).
- **Lo que cambia en las pruebas de C3b:** `UserShowTest` («exactly the nine AdminUser keys») pasa a diez claves.

### R6. El límite de privacidad se prueba en tres capas

1. **La matriz de C3b, ampliada.** `NoStudentTextsTest` suma las claves prohibidas `stdout`, `stderr`, `program`, `nonce`, `report`, `code_sha256` y `raw_sha256`, y siembra testigos en `runs`, `drafts`, `route_notes`, `workshop_progress.note`, `progress_imports.raw_payload` y `report`. Recorre las rutas nuevas, con un escenario para `stats/students/{user}`.
2. **Las listas cerradas.** Cada prueba de ruta compara las claves exactas de la respuesta con `toBe([...])`, sensible al orden (FR-012).
3. **La prueba de arquitectura.** Recorre el texto de `app/Stats/` y de los controladores y pedidos de C5:
   - prohíbe las tablas `drafts`, `attempt_payloads`, `route_notes`, `sync_operations` y `sessions`;
   - prohíbe las columnas de texto y de huellas;
   - permite la palabra `code` sólo como `` `c`.`code` `` (la clave de `catalogs`, con el alias `c`). Por eso C5 no lee la bandera `campaign_seals.code` (cuenta filas de sellos) y toma los lenguajes de `RunLanguage::cases()`, no de `languages.code`;
   - prohíbe el reloj de MySQL (`now()`, `current_timestamp`, `utc_timestamp`, `sysdate`, `curdate`, `curtime`): todo instante es un parámetro tomado de `Instant::now()`, que `travelTo` congela;
   - prohíbe los candados (`for update`, `for share`, `lock in share mode`, `lockForUpdate`, `sharedLock`, `transaction(`, `AccountLock`).

### R7. La población a mano en `tests/Support/StatsWorld.php`

- **Decisión:** una sola población, con instantes fijos y el reloj congelado en `2026-10-20 15:00:00Z` (12:00 en Buenos Aires). Tiene siete cuentas:
  - un admin que estudia;
  - Ana, activa;
  - Beto, activo, con una importación;
  - Caro, deshabilitada;
  - Dani, que nunca practicó;
  - Eva, en supresión;
  - Fede, activo, con un «Borrar todo».

  Hay cinco ejercicios, en tres catálogos, con uno retirado; un mundo, un taller, un paso del recorrido y cuatro ejecuciones con ids fijos. Los valores esperados de cada prueba se contaron a mano sobre esa lista y están escritos en el plan (tarea T005), no se recalculan.
- **El borde de la zona horaria:** el `compile_error` de Ana de `2026-10-06 02:30Z` es el 5 de octubre a las 23:30 en Buenos Aires, y cae en el intervalo del 5.

### R8. La medición en su propio MySQL

- **Decisión:** un perfil `stats-bench` de Compose con `mysql-bench` (la misma imagen, un volumen con nombre, `--skip-log-bin` y 1 GiB de buffer pool) y un servicio `bench` (el target `dev`, que ya trae el currículo). La red es interna. Dos comandos de Artisan:
  - `stats:synthesize`: los alumnos, dos años de intentos con sus pruebas, el progreso derivado y 14 días de `runs`;
  - `stats:measure`: el tiempo en frío de cada lector y el `EXPLAIN` de cada consulta.

  Los dos se niegan a correr si la conexión efectiva no es `mysql-bench/taller_stats_bench`, con la misma comprobación que `TestCase::ensureTestDatabase`.
- **Por qué:** `mysql-test` es un tmpfs de 1 GB, y la escala del ADR (unos 22 millones de intentos y 46 millones de veredictos, con el reparto del sintetizador) pesa decenas de GB. La escala la decidió el usuario el 2026-10-28 (D1): la completa si el disco lo permite y, si no, `--per-day=7500` con extrapolación, siempre con su permiso de disco y de tiempo antes de cargar. Los dos comandos viajan en la imagen con su guarda (D2).
- **El criterio de los índices (FR-039),** sobre el informe de la medición:
  - un lector que tarda más de 2 000 ms en frío;
  - y, en el `EXPLAIN` de una de sus consultas, la tabla `a` (`attempts`) con `type` `ALL` o `index` y más de 100 000 filas estimadas.

  Las dos cosas juntas suman `attempts_attempted_at_outcome_index`. Si sigue arriba de 2 s y el `EXPLAIN` no dice `Using index`, se reemplaza por el cubriente `attempts_attempted_at_user_outcome_index (attempted_at, user_id, outcome, legacy)`. Las dos migraciones están en T017.

#### Resultado de T017 (2026-12-23)

**Condiciones.** Máquina compartida de 4 núcleos y 15 GB, con carga entre 4 y 13 durante las corridas (las dos finales, entre 4 y 8). MySQL 9.7.2 con 1 GiB de buffer pool, reiniciado antes de cada corrida de `stats:measure` (en frío; dentro de una corrida, cada lector aprovecha lo que dejaron los anteriores). Escala reducida (D1): 5 000 alumnos, 730 días y 7 500 intentos por día.

| Dato | Valor |
|---|---|
| `attempts` | 5 475 000 (5 310 210 cuentan) |
| `attempt_tests` | 11 491 734 |
| `exercise_progress` | 1 344 683 |
| `runs` | 105 000 |
| Carga sintética | 15 min 55 s |
| Volumen de MySQL | 3,67 GB antes de los índices; 4,14 GB después |

**Los lectores** (milisegundos). «Original» es el código de C5 sin índices nuevos. «Consultas» corrige las consultas, también sin índices. «500001» suma el primer índice. «Final» es el cubriente 500002, en dos corridas.

| Lector | Original | Consultas | 500001 | Final | Final (2) |
|---|---|---|---|---|---|
| `overview`, 30 días por día | 7 527 | 3 413 | 3 088 | 1 995 | 2 274 |
| `overview`, 366 días por mes | 42 525 | 19 235 | 26 645 | 19 406 | 20 386 |
| `exercises`, 30 días | 301 529 | 26 719 | 26 419 | 20 890 | 21 313 |
| `students`, 100 por página | 4 439 | 4 077 | 4 021 | 3 423 | 3 442 |
| Detalle del alumno, 366 días | 446 | 344 | 434 | 436 | 460 |
| Ficha | 1 | 1 | 2 | 2 | 1 |
| `runs`, 50 | 2 | 2 | 3 | 3 | 4 |
| `queue` | 223 | 223 | 254 | 216 | 184 |

Donde el índice nuevo no interviene, las diferencias entre columnas son carga de la máquina (`overview` de 366 días, de 19 a 27 s).

**Defectos de las consultas** (sin cambiar ningún número; `BucketReadsTest` los cuida):

- Los veredictos por prueba de `exercises` se leían por ejercicio: todo `attempt_tests` y, por cada fila, su intento (268 s). Ahora parten de los intentos del período, con `straight_join`.
- `overview` leía `attempts`, `exercise_progress`, `users` y `progress_imports` dos veces, para la serie y para los totales. Ahora es una lectura con `WITH ROLLUP`.
- `exercises` recorría el progreso cuatro veces (sumas, pistas, predicciones y medianas). Ahora son dos.

**Los planes de los lentos, con el índice final:**

| Consulta | Tiempo | Plan |
|---|---|---|
| Intentos de `overview`, 30 días | 1,4 a 1,6 s | `a`: `range` sobre el cubriente, `Using index`; `u`: `eq_ref`; `Using temporary; Using filesort` por el `count(distinct)` |
| Intentos de `overview`, 366 días | 18 a 19 s | El optimizador parte de `u` y lee `a` por `(user_id, exercise_id, attempted_at)`: 2,7 millones de filas. Forzar el cubriente dio 17 s, así que no se fuerza |
| Alumnos por catálogo (`exercises`) | 6,5 s | `u` y `p` enteros, y una tabla temporal de unos 130 000 grupos (alumno, catálogo, lenguaje y nivel) |
| Sumas y medianas del progreso | 5,0 a 5,2 s | `u`, y `p` por `eq_ref`: 1,34 millones de filas |
| Intentos por ejercicio | 3,4 a 3,6 s | `a`: `ref` sobre `(exercise_id, attempted_at, outcome)` |
| Pistas y predicciones | 3,2 a 3,6 s | Como las sumas |
| Veredictos por prueba | 1,8 a 1,9 s | `a`: `range` sobre el cubriente, `Using index`; `t`: `ref` por la clave primaria |
| Intentos de la lista de alumnos | 3,4 s | `a`: `range` sobre `(user_id, …)`, 109 000 filas con su fila completa (`Using index condition`) |

**La decisión sobre los índices: entran 500001 y 500002.**

- Con las consultas corregidas, `overview` de 30 días tardaba 3,4 s y los veredictos 5,5 s, los dos con `a` en `type ALL` (4,8 millones de filas estimadas): el criterio pide 500001.
- Con 500001, `overview` de 30 días seguía en 3,1 s y sin `Using index`: el criterio pide 500002.
- El 500002 del plan, `(attempted_at, user_id, outcome, legacy)`, no es cubriente (2,8 s, `Using index condition`). La migración suma `counted`, la columna virtual que las consultas leen: así dice `Using index`, y los veredictos pasan de 2,5 a 1,9 s.

| Costo | 500001 | 500002 del plan | 500002 con `counted` |
|---|---|---|---|
| Tamaño | 130 MB | 185 MB | 197 MB |
| `ALTER … INPLACE, LOCK=NONE` | 14 a 17 s | 13 s | 20 a 23 s |

Escritura: insertar 100 000 intentos en un lote (y deshacerlo) tardó una mediana de 3,7 s sin el índice y 3,6 s con el final, en tres rondas alternadas de tres medidas cada una, con valores de 2,4 a 7,9 s. El costo no se distingue del ruido de la máquina.

**El disparador del §9 salta (FR-040).** Con los índices siguen por encima de 2 s `overview` (366 días, y 30 días al límite), `exercises` y la lista de alumnos. Además, hay consultas que pasan el tope de 5 s (`STATS_MAX_EXECUTION_MS`): a esta escala, `overview` de 366 días y `exercises` responderían 503 `stats_timeout`, y como un error no se guarda, la caché no ayuda.

**Extrapolación a la escala completa** (30 000 intentos por día). Es una estimación, no una medición: los intentos son cuatro veces más y el progreso no crece (ya está casi completo, 5 000 alumnos por 274 ejercicios). Se supone que el tiempo crece en proporción, y es optimista, porque los datos dejan de entrar en el buffer pool.

| Lector | Medido | Estimado |
|---|---|---|
| `overview`, 30 días | 2,0 a 2,3 s | 8 a 9 s |
| `overview`, 366 días | 19 a 20 s | 80 s |
| `exercises`, 30 días | 21 s | 40 s |
| `students`, 100 por página | 3,4 s | 14 s |
| Detalle del alumno | 0,45 s | 2 s |

El volumen rondaría 14 GB (unos 0,8 GB del índice nuevo) y la carga sintética, más de una hora.

**Recomendación (no se construye en C5; decide el usuario):**

1. Rollups diarios (§9), que llena el `scheduler`: uno de intentos y veredictos por día y ejercicio, para `overview` y `exercises`, más uno de días por alumno para «alumnos que ejecutaron» (un `count(distinct)` no se suma entre días). Las cifras del progreso actual (catálogos, sumas, pistas y predicciones) necesitan su propio resumen por ejercicio.
2. Una réplica de lectura sola no acorta estos tiempos: aísla a los alumnos de la carga, pero las consultas tardan lo mismo y siguen chocando con el tope.
3. Para la lista de alumnos, un índice cubriente por alumno (el ejemplo de FR-039) sí alcanza: con `(user_id, attempted_at, legacy, counted)` el lector bajó de 4,5 s a 0,15 s. **No entró:** no cumple el criterio de arriba (su plan es `range`, no `ALL` ni `index`) y no está entre los candidatos del plan. Ocupa 191 MB y la escritura en lote fue de una mediana de 4,2 s a 5,8 s, con mucho ruido.

### R10. Las habilidades `viewStats` y `viewRunMetadata` del §4.5

- **Decisión:** las cubre el grupo `admin` de C3b (`account.admin` y `throttle:admin`), sin Gates propios.
- **Por qué:** sólo el rol `admin` las tiene, así que un Gate por habilidad sería lo mismo que el grupo, sin un segundo rol que lo use (YAGNI). Ninguna lleva un `before()` que autorice todo, porque no hay Gates.
- **Si aparece** un rol con acceso parcial (por ejemplo, alguien que ve la cola y no las cuentas), el Gate entra con él.

### R9. Lo que no aplica de «hallazgos-para-planes.md»

- **C5-1** (las pantallas sin dueño): lo resolvió el clarify con F14 (Q4-A).
- **C5-2** (el ejecutor no admite campos de más): C5 no pide métricas nuevas al ejecutor; lee `runs` y `attempts`. No toca B2.
- **C5-3** (tablas nuevas y permisos): C5 no crea tablas ni ubicaciones de Nginx. Las que lee ya tienen `SELECT` para `taller_app` en la matriz de C4 (`specs/008-c4-exposicion/data-model.md`, «Por tabla»), y los índices los aplica `taller_migrate`, que tiene `INDEX` y `ALTER`.
- **C5-4** (la superficie de B3): C5 no toca `app/Runs/Execution/*`, `Program/` ni `Evidence/`. Reutiliza `QuotaPolicy` sin cambiarla. Suma una clave a `config/runs.php`, que no está en `AUDITED_SURFACE` (`impl-b3`, `qa/lib/audit-surface.ts`).
- **Transversal:** TR-1 a TR-17 son del front y no aplican a C5.

## Pendientes de T017 (revisión de la implementación)

Tres límites que la revisión dejó para medir a escala. Los tres quedan como están, con su número (105 000 ejecuciones, 14 días):

- **`runs?since=`:** `runs` no tiene índice por `created_at`, así que la lista recorre la clave primaria desde la más nueva y, con menos filas que la página desde esa fecha, llega hasta el final. Una fecha futura recorre las 105 000 filas en 0,15 s; a la escala completa serían unas cuatro veces más, por debajo de 2 s. Acotar por id supondría atar el filtro a la forma del UUIDv7.
- **`runs?user=`:** el optimizador elige la clave primaria, filtrando: 0,14 s para una cuenta con 7 ejecuciones y 0,25 s para una con 40. No hace falta forzar el índice.
- **El tope de `exercises`:** `MAX_EXECUTION_TIME` es por consulta y la ruta hace una docena larga: a esta escala suma unos 21 s con consultas de hasta 6,5 s. Las que pasan los 5 s ya cortan con 503; un tope por pedido necesitaría que `StatsRows` lleve la cuenta del tiempo gastado, y conviene decidirlo junto con los rollups.

## Context7

Servidor `mcp__44441c24-…` (el primero agotó la cuota). Las versiones son las de `backend/api/composer.lock`: Laravel 13.34.0, Pest 5.3.0, PHPStan 2.2.17, Larastan 3.12.3 y Carbon 3.14.2.

| Librería | Versión | Tema | Conclusión | ¿Cambió el plan? |
| --- | --- | --- | --- | --- |
| Laravel (`/laravel/docs`, 13.x) | 13.34.0 | `Cache::remember` y el store `database` | `remember($key, $seconds, Closure)` guarda lo que devuelve el closure si falta; si el closure lanza, no guarda nada | Sí: el 503 por tope no deja caché sin código extra (SC-007) |
| Laravel (13.x, `upgrade.md`) | 13.34.0 | `cache.serializable_classes` | Desde Laravel 13 vale `false` por omisión: sólo se guardan arreglos y escalares | Sí: `StatsCache` guarda arreglos, nunca objetos (R3) |
| Laravel (13.x) | 13.34.0 | `travel`, `travelTo` y `freezeTime` en las pruebas | `travelTo` congela el reloj de PHP; MySQL sigue con el suyo | Sí: la regla de arquitectura prohíbe el reloj de MySQL (R6) |
| Laravel (13.x) | 13.34.0 | `cursorPaginate` con varias columnas | Arma su propio `WHERE` y su cursor; no pasa por el portón | Sí: cursor propio por id (R4) |
| Laravel (13.x) | 13.34.0 | `after()` de un FormRequest, `date_format` y `after_or_equal` | `after()` devuelve closures que reciben el `Validator` y corren después de las reglas, aunque ya haya errores | Sí: el tope de 366 días se comprueba sólo si no hay errores previos |
| MySQL (`/websites/dev_mysql_doc`) | 9.7 (manual vigente) | La pista `MAX_EXECUTION_TIME` | Sólo en `SELECT` de lectura, después del primer `SELECT`, en milisegundos; si se supera, error 3024 (HY000) | Sí: el portón la inyecta y mapea el 3024 (R1) |
| MySQL | 9.7 | `SLEEP()` interrumpido por la pista | Solo, devuelve 1 sin error; dentro de una consulta mayor, da el error 3024 | Sí: la prueba del tope usa `select 1 … from users where sleep(1) = 0` sobre una tabla con filas |
| MySQL | 9.7 | `JSON_TABLE`, `ON EMPTY` y `ON ERROR` | Por omisión, un valor que falta o no convierte da `NULL`; `ERROR ON EMPTY` y `ERROR ON ERROR` lo vuelven un error | Sí: los cortes llevan los dos (R2) |
| Pest (`/pestphp/docs`, 5.x) | 5.3.0 | `arch()->expect()->not->toUse()->ignoring()` | Prohíbe usos directos de clases o espacios de nombres, con excepciones por clase | Sí: «sólo `StatsRows` usa `DB`» (R6) |
| Larastan (`/larastan/larastan`) | 3.12.3 | Tipos de `DB::select` y del closure de `remember` | Las páginas consultadas tratan los closures de relaciones, no `DB::select` ni `Cache::remember` | No: se copia el patrón que ya pasa el nivel 9 en B2 (`foreach (DB::select(…) as $row) new RowFields(get_object_vars($row), …)`) |
| PHPStan (`/phpstan/phpstan`) | 2.2.17 | El nivel 9 y `mixed` | En el nivel 9, lo único que se puede hacer con un `mixed` explícito es pasarlo a otro `mixed`: no se lo castea ni se le leen propiedades | Sí: el sintetizador lee las filas con `RowFields` en lugar de `(string) $row->id`, y `MeasureStats::explain()` estrecha cada entrada del log con `is_array` e `is_string` |
| Laravel, código fuente (`WebFetch`, `laravel/framework` v13.34.0, `src/Illuminate/Contracts/Cache/Repository.php`) | 13.34.0 | El tipo de `remember()` | `@template TCacheValue`, `@param \Closure(): TCacheValue $callback` y `@return TCacheValue`. Context7 no traía el docblock, así que se leyó el fuente | Sí: `StatsCache` devuelve lo que devuelve el closure sin comprobaciones extra (T004) |
| Carbon (`/briannesbitt/carbon`) | 3.14.2 (la documentación es de 3.11) | `startOfWeek()` y `Carbon\WeekDay` | `startOfWeek(WeekDay\|int\|null $weekStartsAt = null)`, y el enum `WeekDay` tiene `Monday = 1`. Sin argumento, la semana empieza según el locale | Sí: `Period` pasa `WeekDay::Monday` explícito y no depende del locale (T002) |

## Lo que se leyó del código (sobre `24ba9d3d`)

- **Las migraciones:**
  - `attempts` tiene la columna virtual `counted` y los índices `(user_id, exercise_id, attempted_at)` y `(exercise_id, attempted_at, outcome)`. No tiene uno por `attempted_at` solo: es el que el ADR anticipa para C5.
  - `runs` tiene `(status, created_at)` y `(user_id, created_at)`, y ninguno por `created_at` solo.
  - `exercise_progress` tiene `(exercise_id, solved_at)`.
  - `campaign_seals.code` y `catalogs.code` se llaman `code`.
- **Las pruebas de C3b que fijan conteos:**
  - `AdminAccessMatrixTest` («covers exactly the nine routes»);
  - `NoStudentTextsTest` (`toHaveCount(8)` y seis claves prohibidas);
  - `UserShowTest` (nueve claves);
  - `OversizedIdRoutesTest` (seis rutas).
- **Otras piezas:**
  - `PublishedAdminUser` y `PageMeta`;
  - el grupo `admin` en `bootstrap/app.php`, con `throttle:admin` de 120 por minuto (`app/Auth/Limiters.php`);
  - `QuotaPolicy::usage` y `config/runs.php`;
  - `RowFields`, `Instant` e `Iso8601`;
  - `RunWorld`, `ProgressWorld` y `PopulatedAccount`;
  - `Browser::useDatabaseDrivers()`, que pasa la caché al store `database`;
  - `phpunit.xml` (`CACHE_STORE=array`).
- **La configuración de Compose:** `docker/compose.yaml` fija `EXECUTOR_MAX_CONCURRENT` sólo en `executor` y en las réplicas de `worker-runs`; `mysql-test` es un tmpfs de 1 GB.
