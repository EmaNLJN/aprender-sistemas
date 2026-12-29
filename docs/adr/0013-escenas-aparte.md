# ADR 0013 · Las escenas jugables viajan en su propio módulo

- **Estado:** aceptada por el usuario el 2026-12-29, con las escenas del camino a la MMU.
- **Relacionado:** sigue al [ADR 0011](0011-administracion-aparte.md), que pide una decisión por cada módulo nuevo. Las escenas son las de la [spec 036](../../specs/036-r2-escenas-jugables/spec.md).

## Contexto

Con las once escenas de la MMU, el arranque pasó a 1 515 440 caracteres, sobre un tope de 1 500 000. Todas las escenas juntas son unos 64 000, y van a ser más: cada una sirve en un solo ejercicio, y hasta ahora las bajaba también quien no abre ninguno.

## Decisión

1. **Un tercer módulo.** `dist/assets/playground-<huella>.js` lleva las escenas y sus dibujos. `frontend/src/pages/lab/ui/exercise/scene/use-playgrounds.ts` lo pide con `import()` al abrir el laboratorio, desde el mapa, así suele estar cuando se abre un ejercicio.
2. **Mientras no llega, se ve el dibujo del tema,** el mismo de los ejercicios sin escena. Si no llega nunca, queda ése: el ejercicio no depende de la escena, así que no hay aviso ni reintento, y la causa queda en la consola.
3. **Cada módulo con su tope.** El arranque conserva 1 500 000 caracteres, y las escenas tienen 150 000. `qa/build-check.ts` exige estos tres módulos, y que los textos de las escenas no viajen en el arranque.
4. **La hoja sigue siendo una,** como en el ADR 0011.

## Consecuencias

- El taller abre con 1 452 855 caracteres, unos 64 000 menos que sin separarlas, y con lugar para más escenas.
- En la primera visita con una conexión lenta, el dibujo puede cambiar por la escena con el ejercicio ya abierto.
- Una versión nueva borra los archivos de la anterior: quien tenía el taller abierto desde antes, y todavía no había entrado al laboratorio, ve los dibujos hasta que recargue.

## Alternativas descartadas

- **Subir el tope:** el ADR 0011 ya la descartó, por el mismo motivo.
- **Un módulo por escena:** cada ejercicio esperaría a la red. Juntas pesan menos que la administración.
