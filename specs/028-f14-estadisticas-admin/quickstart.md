# Quickstart: F14a · Validación

Cómo se comprueba que F14a entrega «Uso del taller» sin tocar la red vigente y dentro del peso. Los valores de la base los toma T001 y quedan en «Línea base de la implementación» de [research.md](./research.md). Las tareas están en [plan.md](./plan.md). Todo corre desde la raíz del worktree de `f14a/base`, con Node 24 y sin descargar nada, salvo T002 con permiso.

## 1. La línea base (T001)

```sh
npm ci --offline
npm run build
node qa/build-check.ts     # «boot size»: lo que el navegador baja al abrir
npm test
npm run lint 2>&1 | grep -c complexity
E2E_PORT=4173 npm run test:e2e
```

Las ramas B1 a B8 del plan, con sus comandos, van a research.md. F14a no empieza si falta F12a (B1), si F11a está incompleta (B6) o si el doble de la API no guarda `search` (B7).

## 2. Los gráficos

Sin librería (enmienda del 2026-12-28 del [plan](./plan.md)): `git diff master -- package.json package-lock.json` no imprime nada, y `npm run test:unit -- frontend/src/pages/admin/model/bar-chart.spec.ts` fija la geometría, la escala y las fechas.

## 3. Las pruebas de cada unidad

| Unidad | Comando | Esperado |
| --- | --- | --- |
| U1 | `npm run test:unit -- frontend/src/pages/admin/model frontend/src/pages/admin/lib frontend/src/pages/admin/api` | En verde: la lectura de C5, las reglas, el gráfico como datos y los pedidos |
| U1 | `node qa/boot-check.ts && node qa/dist-content-check.ts` | En verde, con la cuenta de T001 |
| U2 | `npm run test:unit -- frontend/src/pages/admin/ui/usage-hooks.spec.tsx frontend/src/pages/admin/ui/usage-pieces.spec.tsx` | En verde |
| U3 | `npm run test:unit -- frontend/src/pages/admin` | En verde, también **todas las specs de F12a sin editar** |
| U3 | `npm run build && npm test` | En verde |
| U4 | `npm run build && E2E_PORT=4195 npm run test:e2e -- specs/admin-usage-overview.spec.ts specs/admin-usage-exercises.spec.ts specs/admin-usage-runs.spec.ts specs/admin-usage-layout.spec.ts` | En verde después de T024 |
| Todas | `npm run lint && npm run format:check && git diff --check` | En verde, con los avisos de complejidad de T001 |

## 4. Las comprobaciones de la Review Focus

```sh
git grep -n "style=\|\.cssText\|setAttribute('style'" -- frontend/src/pages/admin
# nada nuevo

git diff master --stat -- qa/e2e/specs
# sólo los cuatro admin-usage-*.spec.ts nuevos

git diff master -- qa/boot-check.ts qa/dist-content-check.ts qa/load-order-check.ts
# vacío
```

## 5. El peso (T023 y T028)

```sh
npm run build
node -e 'console.log(require("node:fs").readFileSync("dist/index.html","utf8").length)'
```

El total queda bajo **1 500 000** (`BOOT_SIZE_LIMIT`; FR-057). Si se pasa, la tarea se detiene y decide el usuario.

## 6. La red, antes de cada PR

```sh
E2E_PORT=4173 npm run test:e2e -- --repeat-each=3 --retries=0    # T024
E2E_PORT=4173 npm run test:e2e -- --repeat-each=5 --retries=0    # T028
```

Las anotaciones `SC-008` de `admin-usage-layout.spec.ts` (366 días por día y la respuesta con todos los ejercicios) van al PR.

## 7. La revisión manual (acción del usuario, Q4-A)

Con el stack local y datos armados (los comandos de medición de C5 siembran cuentas e intentos):

```sh
docker compose up --build -d --wait
```

En `http://localhost:8080`, con una cuenta de admin, se recorre «Uso del taller»:

- «Resumen» con un período de una semana, por día, y de un mes, por semana;
- «Ejercicios» con un catálogo, un lenguaje y el detalle de un ejercicio;
- «Ejecuciones» con «Actualizar», un filtro y «Más viejas».

Cada vista se recorre sólo con el teclado, a 320 px y con movimiento reducido. Al terminar, `docker compose down`.
