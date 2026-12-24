# AGENTS.md — Taller Rust y Go

## Proyecto

Taller educativo en español con ejercicios de Rust/Go y simulaciones de Sistemas.
La interfaz migra por funcionalidades a **React con TypeScript/TSX**; Vite construye
el HTML y Nginx lo sirve; Nginx también pasa `/api/` a la API Laravel de `backend/api/` (ADR 0004), que
da el contenido a quien tiene sesión. El código del alumno se compila y
se ejecuta en el sandbox propio, por `/api/runs` (ADR 0005, A4).
Atlas, Proyecto, Sistemas, Campaña, Recorrido, Biblioteca y Laboratorio ya están migradas, cada una con su
adaptador legacy temporal; el shell (`frontend/app.js`) es lo que falta.

## Organización

- Antes de cambiar un flujo educativo, leé `README.md`.
- Para agregar o editar contenido del currículo (ejercicios, desafíos, núcleos, mundos,
  talleres, Atlas o guía), leé «Contenido del currículo» en `README.md`: se edita `content/`,
  nunca `build/`.
- Al ubicar código, reorganizar módulos, cambiar contratos o migrar una vista,
  leé `docs/architecture.md`: mapa de fuentes y reglas de React/clean code.
- Para elegir checks, agregar pruebas o trabajar con TDD, leé `qa/AGENTS.md`.
- Para activar, instalar o actualizar skills, leé `docs/agent-skills.md`.
- Para usar o reinstalar React Doctor, Desloppify, gitleaks o los linters de infraestructura
  (actionlint, zizmor, hadolint y shellcheck), leé `tools/quality/AGENTS.md`.
- Para planificar o especificar trabajo del backend o del port del front (hoja de ruta, specs,
  planes, tareas o bugs), leé `.specify/memory/constitution.md` y la hoja de ruta del épico:
  `specs/backend-multiusuario/roadmap.md` o `specs/front-react/roadmap.md`.

El repositorio se reparte en `frontend/` (la web), `backend/` (`api/` y `executor/`) y `docker/`
(Compose y Nginx), según el ADR 0007; `content/`, `tools/`, `qa/`, `build/` y `dist/` quedan en
la raíz. `frontend/` conserva sólo una fuente legacy que falta migrar a React: `app.js`, el shell.
El resto vive en `frontend/src/` por capas FSD (`app`, `pages`, `features`, `entities`,
`shared`); el mapa está en `docs/architecture.md`. `qa/` reúne verificaciones e investigación; `docs/` contiene reglas
específicas de desarrollo; `.agents/skills/` contiene las skills del proyecto.
`specs/` guarda las hojas de ruta y las specs de Spec Kit, y `.specify/`, su constitución,
plantillas y scripts; `docs/plans/` quedó como historia de B1, A1 y C1.
`backend/api/` es la API Laravel del ADR 0004 (PHP-FPM y MySQL en Docker); sus reglas y comandos
están en `backend/api/AGENTS.md`.
`frontend/src/index.html` y `frontend/src/app/main.tsx` son las entradas Vite; `dist/` es la salida
generada. `content/` es la fuente del currículo (YAML y código Rust y Go real);
`tools/content/` la valida y genera `build/curriculum.json`, otra salida ignorada que
la API importa a MySQL. El arranque pide el contenido a `/api/` (`frontend/src/app/boot/` y
`frontend/src/shared/api/content/`); los checks y la red E2E lo sirven con una API simulada. Los `CLAUDE.md` sólo importan este archivo y
los de cada carpeta para Claude Code; `.claude/` contiene symlinks de skills y subagentes.

`backend/executor/` es el ejecutor Go del ADR 0005, un servicio interno que compila y ejecuta Rust y
Go en contenedores endurecidos (gVisor por omisión); sus reglas están en `backend/executor/AGENTS.md`.
La API lo usa desde la cola `runs` (B2, `specs/005-b2-api-ejecuciones/`): el servicio `executor` vive sólo
en la red interna `sandbox`, y Compose levanta un `worker-runs` por cada lugar del ejecutor.

## Comandos

Desde la raíz, con Node y npm instalados (Docker usa Node 24):

```sh
npm ci
npm run build
npm test
```

El `Makefile` de la raíz envuelve estos comandos y los de Docker de más abajo. `make help` los
lista: `make setup` la primera vez, y después `make up`, `make down`, `make check` y `make e2e`. La
fuente sigue siendo los scripts de npm y Compose. Un comando nuevo entra como script, y como target
sólo si se usa seguido.

Para la verificación habitual, `npm run build` regenera todos los assets y
`npm test` ejecuta la suite local completa. `npm run lint` ejecuta ESLint;
`npm run format:check` comprueba formato sin editar. `npm run format` aplica
Prettier a todo el código propio; `.prettierignore` excluye skills importadas,
salidas generadas, Markdown y el shell `frontend/src/index.html`.

Las pruebas del front siguen el [ADR 0008](docs/adr/0008-pruebas-del-front.md): Vitest prueba la
lógica y los componentes (`npm run test:unit`, que `npm test` también corre) y Playwright, la red de
punta a punta contra el `dist/index.html` construido (`npm run test:e2e` después de `npm run build`,
con el navegador que baja `npm run test:e2e:install`; no forma parte de `npm test`, porque la imagen
web no tiene navegador).

Vite empaqueta React, las fuentes legacy y los estilos en un solo módulo y una sola hoja de
`dist/assets/`, que enlaza `dist/index.html`. El HTML no lleva código en línea y no funciona con
`file://`: lo sirve Nginx, que pone el nonce de la política (ADR 0009). El currículo
no sale en el build: llega de la API, y el navegador guarda la última copia en IndexedDB.
`build/curriculum.json` sale de `content/` con `npm run curriculum`, que corre antes de
`npm run typecheck` (y por eso de `build` y `test`) y de `npm run dev`.
Los checks
de `qa/` validan el currículo y los contratos de comportamiento por separado.

Para construir y servir con Docker:

```sh
docker compose --profile sandbox-images build
docker compose up --build -d --wait
docker compose down
```

El primer comando construye las dos imágenes del sandbox, sin las que el ejecutor no arranca:
corrélo la primera vez y al menos una vez por semana (ADR 0005). Con el `Makefile`, son
`make sandbox-images`, `make up` y `make down`.

El stack incluye `worker-mail`, el único servicio que manda correo (C3c); sin configurarlo, el taller
queda en modo sólo link. El perfil `dev` suma Mailpit, un buzón local en `http://127.0.0.1:8025`.

La web queda en `http://localhost:8080`. Para servir `dist/` generado en
el host como preview (el HTML y los avisos de licencia; el contenido llega por `/api/` del stack), usá `docker compose -f docker/compose.preview.yaml up --build -d --wait`
y abrí `http://localhost:8765`; detenelo con
`docker compose -f docker/compose.preview.yaml down`. El progreso de ambos puertos es independiente.

No se entra al taller sin cuenta. La vista previa necesita el stack levantado, porque se une a su red para
llegar a la API, y `npm run dev` pasa `/api/` al stack en el puerto de la variable de entorno `TALLER_PORT`
(8080 por omisión). La sesión de 8080 vale también en 8765 y en 5173, porque las cookies no distinguen puertos.
`npm run preview` no pasa `/api/`.

Docker necesita un `.env` en la raíz con `APP_KEY`, `MYSQL_ROOT_PASSWORD`, las contraseñas de los seis
usuarios de MySQL (`{APP,RUNS,MAIL,MIGRATE,BACKUP,AUDIT}_DB_PASSWORD`),
`LOG_HMAC_KEY`, `EXECUTOR_TOKEN` y `EXECUTOR_DOCKER_GID`: `sh backend/api/scripts/init-env.sh` agrega los
que falten. `EXECUTOR_DOCKER_GID` sale del socket de Docker (`DOCKER_SOCKET` indica otra ruta) y, sin
socket, el script falla. Un `.env` de antes de C4 necesita correr el script otra vez. Ese archivo queda
fuera de Git y del contexto de Docker. `PRIVACY_VERSION` también va ahí (opcional; por omisión,
`2026-12-dev-2`) y tiene que coincidir con la versión de `frontend/src/entities/privacy-notice`. Las pruebas de la API (`npm run api:test` y las demás de `backend/api/AGENTS.md`)
usan Docker y no forman parte de `npm test`.

El modo público (dominio propio, HTTPS y respaldos) se opera sólo con `sh docker/public.sh`, sobre un
proyecto aparte (`taller-publico`); la guía es `docs/operacion-publica.md`. Sus checks usan Docker y no
forman parte de `npm test`: `npm run api:grants:check` (contra el stack levantado), `npm run public:check`,
`npm run public:acme-check` y `npm run public:backup-check`. El recorrido en un navegador contra un stack
real es `STACK_BASE_URL=<url> npx playwright test --config qa/e2e/stack.config.ts`.

## Convenciones

- Separá contenido, modelos, persistencia, transporte e interfaz. Organizá la
  migración a React por funcionalidades y mantené interfaces explícitas.
- Conservá IDs, compatibilidad de progreso y la distinción entre compilación real,
  simulaciones y pasos manuales. Las reglas detalladas están en `docs/architecture.md`.
- Usá TDD para cambios de comportamiento: una prueba que falle por la razón
  esperada, una implementación mínima y revisión antes de refactorizar en verde.
- El código y las pruebas van en inglés: identificadores, nombres de tests y comentarios. Van en
  español la interfaz, el contenido, los mensajes que lee quien usa u opera el taller, la
  documentación y todo lo que genera Spec Kit. Conservá accesibilidad de teclado, diseño móvil
  y movimiento reducido.
- Preferí soluciones portables entre Linux y macOS.
- El código se explica solo, con nombres precisos y pruebas que documentan el comportamiento
  (TDD). Comentá sólo una función, clase o método cuya complejidad lo exija, o para dejar una
  referencia puntual: un bug, una RFC o una decisión de un ADR.
- Editá fuentes y regenerá assets; conservá licencias y sincronizá el lockfile.
- Usá ESLint para reglas de código y Prettier para formato, con configuraciones
  separadas. Los avisos de complejidad requieren revisión; no desactives reglas
  globalmente para ocultar un defecto. Conservá el formato original de las skills.
  Registrá en `.git-blame-ignore-revs` los commits que sólo cambien formato.
- Mantené credenciales, rutas locales, cachés, progreso y resultados generados fuera
  de Git; actualizá `.gitignore` y `.dockerignore` al introducir nuevas salidas.
- Entregá cada cambio como pull request, con título y descripción en inglés. El título sigue
  la notación de Angular (`type(scope): subject`, por ejemplo `feat(api): serve the curriculum
  from MySQL`); la descripción cuenta el problema completo: el contexto, qué faltaba o fallaba
  y por qué, qué cambia, cómo se verificó y qué queda pendiente.

## Módulos y frameworks JavaScript

- Escribí el código nuevo de la aplicación en **TypeScript como ES modules**: `.ts`
  para lógica y datos, `.tsx` para React, y siempre `export`/`import`. No agregues
  `module.exports` ni `require()` en fuentes nuevas.
- Migrá JavaScript por funcionalidades; `allowJs` admite el legacy sin convertirlo
  en bloque. No uses `.mjs` ni `.cjs` cuando el archivo pueda ser TypeScript: los
  checks de `qa/` y las configuraciones ya son `.ts` ejecutados por Node 24.
- En archivos de componentes, hooks, contextos o providers con una única abstracción
  principal, declarala como `const` con nombre, hacé coincidir archivo e identificador
  y escribí `export default Nombre` al final. Conservá ese nombre en el import.
- En utils, helpers, constants y módulos con varias capacidades pares, usá exports
  nombrados. Los specs no exportan salvo que otro archivo consuma deliberadamente
  un fixture o helper. Si un módulo reúne contexto, provider y hook públicos, separalo
  por responsabilidad o mantené exports nombrados; no elijas un `default` arbitrario.

```ts
// frontend/src/pages/atlas/model/filter-concepts.ts
interface Concept {
  level: string;
}

interface Filters {
  level: string;
}

export function filterConcepts(concepts: Concept[], filters: Filters): Concept[] {
  return concepts.filter(concept => concept.level === filters.level);
}

// ESM consumer.
import {filterConcepts} from './filter-concepts';
```

- Para formas de objetos, props y contratos públicos, preferí `interface`.
  Reservá `type` para capacidades que lo requieran, como uniones, tuplas,
  primitivas, tipos mapeados o condicionales. No conviertas declaraciones
  existentes sólo por estilo; la elección debe expresar una diferencia útil.

- La interfaz nueva usa **React con TypeScript/TSX** y **Vite**. `frontend/src/app/` contiene
  la entrada y los adaptadores `window.Taller*` (`frontend/src/app/legacy/`); cada vista migrada
  es un slice de `frontend/src/pages/` (Atlas es el primero). Conservá un adaptador pequeño en
  `frontend/src/app/legacy/` cuando una vista legacy todavía dependa de `window.Taller*`.
- Aplicá Feature-Sliced Design de forma incremental: empezá por `app`, `pages` y
  `shared`, y creá slices en `features` o `entities` sólo cuando exista una
  responsabilidad de negocio estable y reutilizada. Cada slice expone una API
  pública pequeña; los imports sólo apuntan a capas inferiores y no atraviesan
  internals de otro slice. No agregues capas, barrels ni carpetas vacías por anticipado.
- No agregues un servidor Node directo ni Express sólo para servir archivos estáticos:
  Vite construye la aplicación y Nginx sirve la salida. Incorporar un backend exige
  un caso de uso que no pueda resolverse en el cliente, una interfaz explícita, pruebas
  y un ADR. Para ese caso, evaluá primero Hono por portabilidad Web Standards y
  Fastify si el despliegue será exclusivamente Node; Express sigue siendo válido
  cuando su ecosistema o compatibilidad sea una necesidad concreta. El backend vigente es
  Laravel en `backend/api/` (ADR 0004).
- No mezcles frameworks de interfaz en una misma migración. Astro queda como alternativa
  para una futura arquitectura dominada por contenido estático e islas, no como capa
  adicional sobre React/Vite sin una decisión registrada.
- Para estado React local y simple, usá `useState`/`setState`; derivá durante el render
  lo que pueda calcularse y no eleves el estado sin consumidores compartidos reales.
- Mantené cada componente enfocado en una responsabilidad de interfaz. Cuando uno
  coordine reglas de dominio, persistencia, efectos y varias regiones visuales,
  separá esas responsabilidades en componentes, hooks o módulos con contratos claros;
  no extraigas wrappers triviales sólo para reducir líneas.
- Evitá prop drilling: un componente intermedio no debe reenviar datos que no usa.
  Preferí composición con `children`, estado cerca de sus consumidores y un contexto
  o provider acotado cuando varios descendientes compartan una responsabilidad.
  Conservá props directas cuando siguen siendo el contrato local más simple.
- Reservá `useEffect` para sincronización externa. Si un effect mezcla ciclos de vida
  independientes, varios effects comparten una misma responsabilidad o el cableado de
  estado y efectos oculta el render, extraé un hook con entradas, salidas y cleanup
  explícitos. La cantidad de effects es una señal de revisión, no un umbral automático.
- Para estructuras de estado cliente complejas o compartidas entre funcionalidades,
  usá Zustand con acciones explícitas y selectores pequeños; no suscribas un componente
  al store completo ni guardes valores derivados que puedan calcularse con un selector.
- Para estado navegable que deba persistir en la URL —búsqueda, filtros, pestaña o
  selección enlazable— usá nuqs con `NuqsAdapter`, parsers y defaults explícitos; la
  query string es la fuente de verdad y no se duplica en `useState` o Zustand.
- Instalá Zustand o nuqs sólo al aparecer el primer caso real y sincronizá
  `package.json`/`package-lock.json`; no agregues stores ni adaptadores preventivos.

## Trabajo con subagentes

- Reservá el agente principal para análisis, decisiones de arquitectura, revisión e
  integración, con el modelo más capaz y razonamiento máximo: en Claude Code, Opus 5.5
  con effort `max`. Los análisis y revisiones delegados usan el mismo nivel
  (`.claude/agents/revisor.md`).
- Para implementaciones mecánicas o slices bien delimitados, delegá en un subagente
  económico con archivos, contratos y checks explícitos: en Claude Code,
  `.claude/agents/implementador.md` (Sonnet 5.5, effort `medium`); en Codex, `gpt-6-luna`.
- Revisá siempre el diff producido por el subagente y ejecutá desde el agente principal
  los checks proporcionales al riesgo; delegar implementación no delega la decisión ni
  la responsabilidad por el resultado.
- Paralelizá sólo slices con archivos disjuntos. `frontend/src/app/main.tsx`, `package.json`, las
  configuraciones y la documentación se integran desde el agente principal.

## Código entendible y pruebas útiles

- Priorizá código simple y entendible sobre soluciones ingeniosas o elegantes.
  Elegí nombres explícitos, pasos visibles y control de flujo fácil de seguir.
  Una abstracción se justifica cuando reduce complejidad real para quien lee o cambia el código.
- Revisá complejidad ciclomática y anidación al agregar o modificar lógica con muchas
  decisiones. Más de 10 por función es una señal inicial de revisión, no una orden
  de fragmentar código. Aplicá los criterios y ejemplos de `docs/architecture.md`.
- Evaluá archivos grandes por responsabilidades, cohesión, acoplamiento, cantidad de
  exports y costo de navegación. La complejidad ciclomática mide caminos de una
  función, no el tamaño de un archivo; modularizá por seams con nombre y contrato,
  no por una cuota arbitraria de líneas.
- Evitá tests tautológicos: el valor esperado debe venir del contrato, una consigna
  o un ejemplo resuelto de manera independiente, no del mismo algoritmo que se prueba.
  Cada test debe poder detectar un comportamiento incorrecto concreto.
- Probá comportamiento observable; evitá tests de funciones privadas, snapshots
  indiscriminados o mocks que sólo confirmen cómo está escrita la implementación.
- Refactorizá con un motivo concreto y pruebas de comportamiento en verde.

Ejemplo de legibilidad: preferí una condición explícita a coerciones compactas.

```js
// Avoid: the reader has to decode a numeric coercion inside the accumulator.
const total = tests.reduce((n, t) => n + +(t.passed === true), 0);

// Prefer: it says directly what is being counted.
const passedCount = tests.filter(test => test.passed === true).length;
```

Ejemplo de pruebas para ese contrato:

```js
const tests = [{passed: true}, {passed: false}, {passed: true}];

// Tautological: recomputes the expected value with the same implementation.
assert.equal(countPassed(tests), tests.filter(t => t.passed === true).length);

// Useful: the expected value comes from the example, which has two passing cases.
assert.equal(countPassed(tests), 2);
```

Estos ejemplos ilustran el criterio; no agregan funciones ni reglas nuevas al currículo.

## Skills y documentación

Leé el `SKILL.md` local de la capacidad pertinente antes de aplicarla; activá sólo
las necesarias. Usá `clean-code` para legibilidad, `codebase-design` para interfaces,
`tdd` para cambios de comportamiento, las skills de Vercel para código React,
`tailwind-design-system` para estilos con Tailwind, `laravel-specialist`,
`laravel-tdd` y `laravel-security` para el backend Laravel, y `php-pro` para DTOs,
value objects y tipos de PHP moderno.
`.agents/skills/` es la fuente única; `.claude/skills/` sólo contiene symlinks por skill.
El inventario y los criterios de uso están en `docs/agent-skills.md`.

Usá `context7-mcp` al cambiar APIs o configuración de dependencias: resolvé el ID,
consultá el tema concreto y contrastá la versión con `package-lock.json`. Si el MCP
no está disponible, usá documentación oficial. Usá `find-skills` para nuevas
capacidades, verificando fuente y alcance además de popularidad.

## Verificación y mantenimiento de la guía

Antes de cerrar un cambio, ejecutá los checks aplicables de `qa/AGENTS.md` y
`git diff --check`. Informá resultados y limitaciones. En cada PR, `.github/workflows/ci.yml`
corre los checks del front, de la API (Pint, PHPStan y Pest) y del ejecutor, gitleaks sobre
sus commits, React Doctor y el lint de infraestructura (job `infra`); además,
`.github/workflows/audit-summary.yml` comprueba el resumen de la auditoría del currículo cuando el
PR toca la superficie auditada: un PR se mergea con todos en verde. Un PR que sólo cambia Markdown fuera de `content/` saltea los tres primeros, y GitHub los
cuenta en verde (`.github/scripts/needs-full-ci.sh`); gitleaks e `infra` corren siempre. React
Doctor corre sólo si el PR toca React (`.github/scripts/touches-react.sh`) y falla por un error
nuevo, no por avisos. Para documentación,
comprobá rutas, comandos y enlaces locales; para UI, revisá también el navegador.

Actualizá esta guía cuando cambien comandos, arquitectura o convenciones.
Agregá reglas específicas en el documento correspondiente o en un `AGENTS.md`
local cuando una carpeta necesite instrucciones propias. Registrá decisiones
sustanciales de migración en `docs/adr/` al tomarlas, sin crear carpetas vacías.

Base: [ejemplo oficial de AGENTS.md](https://agents.md/), adaptado a los comandos y
contratos reales de este proyecto; consultado el 2026-10-03.
