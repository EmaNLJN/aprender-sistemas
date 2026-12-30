# E7 · Desafíos

**Creada**: 2026-12-30

**Estado**: dificultad aprobada por el usuario el 2026-12-30 sobre una muestra de tres. Los textos de los cuarenta y los de la pantalla, aprobados por el usuario el 2026-12-30.

**Extiende a**: [`031-e3-diy-estructuras`](../031-e3-diy-estructuras/spec.md), [`033-e4-diy-kernel`](../033-e4-diy-kernel/spec.md) y [`034-e5-diy-mmu`](../034-e5-diy-mmu/spec.md), que presentan los temas. Vale la regla de Esenciales: los IDs siguen el correlativo y las etapas nuevas van al final ([ADR 0010](../../docs/adr/0010-esenciales-ids-y-etapas.md)).

## Intención

Los ejercicios de los temas DIY traen buena parte del código hecha y tres pruebas: alcanza para entender la idea, y salen a la primera. El usuario pidió lo que sigue: «no me gustaría que me des un código, si no dame los casos de specs que mi implementación se espera que haga», con restricciones, entre 10 y 100 casos, y «best case, worst case, edge case, pero obviamente que la persona no lo sepa».

Un desafío da un problema que se resuelve con la estructura del tema. Lo difícil está en los bordes, y en que la solución no tarde demasiado.

## Qué recibe el alumno

- La firma de la función, vacía. Nunca código que ya haga algo.
- El enunciado, las reglas, tres ejemplos y las restricciones: tamaños, valores, 10 segundos y 256 MB para todos los casos juntos, y los paquetes de Go que ya están.
- Los demás casos, cerrados: se ven como «Caso 1», «Caso 2»… y si pasan o no. Sólo se abre el primero que no pasa, con lo que entra y lo que se espera. Si el programa se corta, por tiempo, por memoria o por una función que se llama a sí misma demasiadas veces, ese es el caso en el que se cortó.
- Tres pistas, si las pide.
- La solución y el programa con todas las pruebas, recién cuando pasa todo.

Toda regla está escrita antes de los casos: ninguna se descubre en un caso cerrado. Lo que no se avisa es dónde están las trampas.

## Los casos

Cada caso lleva en su `exercise.yaml` la clave `covers`: `ejemplo`, `tipico`, `mejor`, `borde` o `peor`. El generador la controla y no la publica. Exige entre 10 y 100 casos, que los tres primeros sean los ejemplos, que haya al menos un mejor caso, un peor caso y un borde, y que ninguno se llame de otra manera que «Caso N».

Los casos salen de un oráculo, en `qa/challenges/`: una función que sigue el enunciado palabra por palabra, lenta y sin ninguna idea en común con la solución. Para los tamaños a los que no llega hay otra, por un camino distinto, y las dos tienen que coincidir en miles de entradas al azar. `node qa/challenge-oracle-check.ts` compara lo que contesta con lo publicado en los dos lenguajes, y con `--write` lo actualiza.

Quien escribe un desafío prueba sus casos contra soluciones equivocadas: una por regla y por trampa, y la primera idea que se le ocurre a cualquiera, que tiene que caer por tiempo o por memoria en los dos lenguajes. También contra otras correctas, que tienen que pasar.

## Los cuarenta

Uno por cada tema DIY, y cuatro de repaso. Son los mismos en Rust y en Go, en ocho grupos de cinco, al final de la pestaña DIY.

| Grupo | Desafío | Tema | Casos |
| --- | --- | --- | --- |
| De estructuras | `403` · Minutos ocupados | Listas | 30 |
| De estructuras | `404` · Deshacer y rehacer | Pilas | 38 |
| De estructuras | `405` · El molinete | Colas | 30 |
| De estructuras | `406` · La misma plata | Hashing | 31 |
| De estructuras | `407` · ¿Cuándo hace más calor? | Repaso | 31 |
| De árboles | `408` · El camino más largo | Árbol binario | 32 |
| De árboles | `409` · ¿Está bien ordenado? | Árbol de búsqueda | 35 |
| De árboles | `410` · Varillas torcidas | Balancear | 32 |
| De árboles | `411` · El tren que saltea | Skip list | 33 |
| De árboles | `412` · El archivero | B-Tree y B+Tree | 35 |
| De árboles, segunda parte | `413` · Las letras justas | Tries | 32 |
| De árboles, segunda parte | `414` · La raíz que cambia | Merkle | 32 |
| De árboles, segunda parte | `415` · La punta de la cadena | Los árboles de las criptomonedas | 34 |
| De árboles, segunda parte | `416` · La sala de espera | Repaso | 35 |
| De árboles, segunda parte | `417` · ¿Quién va ganando? | Repaso | 32 |
| De punteros | `418` · La vuelta de los papeles | ¿Dónde vive un dato? | 32 |
| De punteros | `419` · Correr la fila | Prestar, mover y compartir | 32 |
| De punteros | `420` · ¿Dónde se juntan? | Una cadena de verdad | 32 |
| De punteros | `421` · Los que tapan | Un árbol con punteros | 33 |
| De punteros | `422` · El último apaga la luz | Compartidos y peligrosos | 34 |
| Del kernel | `423` · Un circuito de compuertas | Compuertas | 34 |
| Del kernel | `424` · Repetir adentro de repetir | Una máquina que obedece | 35 |
| Del kernel | `425` · El renglón de arriba | Hablar con el mundo | 35 |
| Del kernel | `426` · Hasta dónde llega | Quién manda | 33 |
| Del kernel | `427` · Un timbre adentro de otro | El timbre | 35 |
| Del kernel y los bits | `428` · Vecinos sin saberlo | Cada uno en su mundo | 32 |
| Del kernel y los bits | `429` · Pedidos de confianza | Pedir permiso | 33 |
| Del kernel y los bits | `430` · ¿Cuándo termina el mío? | Repartir turnos | 33 |
| Del kernel y los bits | `431` · Cuántas luces | Bits | 33 |
| Del kernel y los bits | `432` · El que vino solo | Trucos con bits | 32 |
| De la MMU | `433` · Viajes a la memoria | Traducir una dirección | 34 |
| De la MMU | `434` · ¿Cuántas hojas tiene el mapa? | Un mapa de cuatro pisos | 32 |
| De la MMU | `435` · El cuaderno de atajos | Recordar lo buscado | 33 |
| De la MMU | `436` · Copiar recién al escribir | Permisos y fallas | 32 |
| De la MMU | `437` · Todo lo que entra | Memoria virtual | 30 |
| De la memoria | `438` · La que hace más tiempo que no se usa | ¿A quién sacar? | 30 |
| De la memoria | `439` · El hueco más grande | Repartir la memoria | 32 |
| De la memoria | `440` · Un mapa adentro de otro | Una computadora adentro de otra | 32 |
| De la memoria | `441` · ¿Cuánto tarda? | La MMU completa | 31 |
| De la memoria | `442` · ¿Cuánta memoria hace falta? | Repaso | 30 |

## Qué no cambia

Los ejercicios publicados, sus pruebas y su progreso. Tampoco la base de datos ni la API: `covers` no sale del código fuente.

## Queda fuera

- Mostrar en qué caso se cortó una solución demasiado lenta: hoy se corta la ejecución entera. El revisor lo explica sin hablar de bucles que no terminan.
- Medir cuánto tarda cada caso, o comparar tiempos entre alumnos.
