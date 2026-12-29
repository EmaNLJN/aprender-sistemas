# R2 · Escenas jugables

**Creada**: 2026-12-29

**Estado**: estilo aprobado por el usuario el 2026-12-29 sobre una muestra. En curso: las ocho del kernel.

**Extiende a**: [`032-r1-miniatura`](../032-r1-miniatura/spec.md), donde un solo ejercicio se podía jugar.

## Intención

Que el dibujo de un ejercicio se pueda tocar, y conteste. Quien apretó el timbre en medio de una orden, y vio que primero se termina, llega al código sabiendo qué tiene que pasar.

## Las del kernel

Una por tema, en el ejercicio donde más ayuda. En los demás queda el dibujo del tema.

| Tema | Rust | Go | Qué se toca |
| --- | --- | --- | --- |
| Compuertas | `243` | `243` | Las dos llaves de la pieza, y una libreta con las cuatro combinaciones |
| Una máquina que obedece | `252` | `252` | Una orden por vez, con los registros y la memoria a la vista |
| Hablar con el mundo | `253` | `253` | Un lugar, un color y una letra, y en qué casas caen |
| Quién manda | `258` | `258` | La misma orden, dada por un programa y por el kernel. En Go, el programa frenado no da más |
| El timbre | `264` | `264` | En Rust, atender anotando o sin anotar; en Go, tocar el timbre en medio de una orden |
| Cada uno en su mundo | `268` | `268` | La misma dirección en dos programas |
| Pedir permiso | `273` | `273` | El menú de pedidos, y uno que no existe |
| Repartir turnos | `279` | `278` | El reloj, los que esperan una tecla o un archivo, y a quién le toca |

## Reglas

- **Deja probar, y también equivocarse.** Una escena no corrige: cuenta qué pasó.
- **No da la solución.** Muestra qué tiene que pasar, y no cómo se escribe. Tampoco contesta la predicción del ejercicio: hay que tocar algo para verlo y, si se puede, con otros datos.
- **Habla con las palabras del ejercicio.** «Casa» en Rust, «casillero» y «dirección» en Go, y los valores como los escribe cada lenguaje.
- **No guarda nada.** Al salir, vuelve a empezar, y no cuenta como progreso.
- **Se usa sin mirar el dibujo.** Todo lo que se toca es un botón, y lo que pasó se anuncia con un texto. El dibujo repite, y no agrega. Ningún botón se deshabilita: si algo no se puede, la escena dice por qué.

## Qué no cambia

Los ejercicios, sus textos, sus pruebas y lo que se guarda.

## Cómo se comprueba

- Vitest prueba qué contesta cada escena, y que cada tema del kernel tenga una por lenguaje.
- `qa/e2e/specs/lab-playgrounds.spec.ts` las usa con el teclado, a 360 px, y mira que no se guarde nada.
