# ADR 0010 · Esenciales: su código, sus IDs y sus etapas

- **Estado:** aceptada en lo que el usuario decidió en el clarify de E1 (Q1 a Q5, 2026-10-28). La regla para una etapa nueva fuera de Esenciales (decisión 7) espera su aprobación.
- **Relacionado:** cierra la decisión 1 del [ADR 0006](0006-modelo-de-datos-y-api-multiusuario.md) §13 y el punto 9 de las fases del [ADR 0004](0004-backend-laravel-mysql-contenido-y-progreso.md). Es el ítem E1 de `specs/backend-multiusuario/roadmap.md`, con su [spec](../../specs/026-e1-esenciales/spec.md).

## Contexto

El primer ejercicio de Inicial da por sabido qué es una firma y qué devuelve una función. Faltaba un escalón para quien nunca programó. Sumarlo tocaba tres cosas que hasta ahora se podían dar por fijas: los niveles eran cuatro, los IDs correlativos coincidían con un catálogo y la etapa de un ejercicio sale de su posición en el manifiesto. El progreso guardado apunta a esos IDs, así que nada de lo publicado podía cambiar.

## Decisión

1. **Un código, `essentials`, para el catálogo y para el nivel.** Es el único catálogo con lugar en la cadena (posición 1). El nivel vale sólo para los ejercicios: los talleres, los mundos y el Atlas siguen con cuatro.
2. **Los IDs siguen el correlativo del lenguaje:** `rust-138`, `go-138` y los que vengan. El ID no dice a qué catálogo pertenece.
3. **La sección va al final del manifiesto,** y sus etapas empiezan en la 50. Así no se corre ninguna etapa publicada. En el mapa, los temas y los ejercicios de Esenciales se numeran dentro de Esenciales: 01, 02… El ID se ve en la dirección del ejercicio.
4. **Dos porciones más, después de la guía:** `essentials.rust` y `essentials.go`. Las 17 anteriores conservan sus bytes, y el front pide las 19 como obligatorias. Una copia sin conexión de antes de E1 se descarta, y el arranque que la descarta hace recargar a las demás pestañas de la cuenta: una con la versión anterior no conoce los IDs nuevos y los sacaría del progreso del navegador.
5. **Primero en el catálogo de ejercicios y en la auditoría.** «Un desafío para hoy» lo ofrece sólo a quien no resolvió nada de ese lenguaje fuera de Esenciales.
6. **Se vuelve atrás retirando el catálogo,** no borrándolo: los ejercicios quedan marcados como retirados y el progreso de quien los hizo se conserva.
7. **Una etapa nueva va siempre al final de su sección.** En `essentials` eso no corre nada. En `lab`, `quests` o `systems` corre una posición a todas las que siguen, también a las de Esenciales: les cambian la etapa y la huella del contenido, nunca el ID, la huella de corrección ni el progreso. Por eso una etapa nueva ahí es un ítem propio, con su ADR, que decide cómo numerar.

## Consecuencias

- `qa/content-baseline-check.ts` fija la etapa de los 274 ejercicios anteriores contra `qa/fixtures/content-baseline-e1.json`, que no se regenera. Con `--full` compara también las huellas de las 17 porciones y de cada ejercicio.
- `qa/content-check.ts` fija que las etapas de Esenciales siguen a la 49 y traen de a cinco ejercicios.
- Cada alumno pide dos recursos más al entrar. Un aula de 40 que abre a la vez desde una conexión pasa de unos 760 pedidos a unos 840, así que la ráfaga de la zona `api` de Nginx sube de 800 a 1 200, el último escalón que aceptó el usuario (spec 008, R26).
- La primera actualización de un taller en uso suma el valor al final del ENUM de `exercises.level` y después importa el contenido. No toca el progreso.

## Alternativas descartadas

- **Una sección dentro de Inicial:** sin nivel nuevo, pero el alumno no ve ningún escalón antes de Inicial.
- **Renombrar Inicial:** cambia el nombre en el Atlas, la campaña y Sistemas, y no suma nada a quien empieza.
- **Un prefijo propio en los IDs** (`rust-e01`): dice el catálogo, pero rompe el correlativo que esperan los controles y el progreso, sin que el alumno lo vea.
- **Poner Esenciales al principio del manifiesto:** corre la etapa de los 274 ejercicios publicados.
