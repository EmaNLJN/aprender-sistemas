# R1 · El diseño «Miniatura»

**Creada**: 2026-12-28

**Estado**: diseño aprobado por el usuario el 2026-12-28 sobre maquetas, en curso

**Input**: «que mejores el diseño, no me gusta; más minimalista, como se usa de forma moderna, sorprendeme»

## Intención

Que el taller sea lindo de abrir y se entienda de un vistazo. El dibujo no decora: explica. Quien ve la torre ya sabe qué es una pila.

## Qué cambia

| Sección | Su edificio | Qué cuenta |
| --- | --- | --- |
| Recorrido | Una escalera de doce escalones | En qué sesión vas |
| Laboratorio | Uno por tema | La idea del tema |
| Ejercicio | El del tema, al lado del código | En «¿Quién tiene ese ticket?» se puede jugar |
| Campaña | Cuatro mundos | Cuáles están abiertos |
| Sistemas | Un edificio sin paredes | Las tres familias de talleres |
| Atlas | Una casa sin techo | Un cuarto por área |
| Biblioteca | Un estante | |
| Proyecto | Una obra | Un piso por hito terminado |
| Método | Un cuaderno | |
| Ingreso | Una torre con la puerta abierta | |

La administración lleva los colores y la letra, sin edificio: es una pantalla de trabajo.

## Qué no cambia

- Ninguna función se pierde. Lo que la maqueta no mostraba tiene un lugar.
- Las direcciones, lo que se guarda, los IDs y los textos de los ejercicios.
- El teclado, el lector de pantalla y el movimiento reducido.

## Cómo se comprueba

- Las suites de Vitest y del navegador, con las pruebas de aspecto actualizadas.
- Ninguna página se desplaza de costado a 360, 700 y 1100 px (`shell-style.spec.ts`).
- El usuario aprueba los textos nuevos y las pruebas existentes que cambian antes de integrar.

## Queda para después

- **Más escenas para jugar.** Sólo un ejercicio tiene la suya; siguen las de DIY.
- **Comprobar con un lector de pantalla de verdad.**
