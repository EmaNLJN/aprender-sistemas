# R2 · Escenas jugables

**Creada**: 2026-12-29

**Estado**: estilo aprobado por el usuario el 2026-12-29 sobre una muestra. Las del kernel, las del camino a la MMU y las de punteros están publicadas. Las de pilas, colas, hashing y árboles, aprobadas por el usuario el 2026-12-29. Con ellas, cada tema DIY tiene la suya.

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

## Las del camino a la MMU

También una por tema. Cuando los dos lenguajes cuentan historias distintas, la escena también lo es.

| Tema | Rust | Go | Qué se toca |
| --- | --- | --- | --- |
| Bits | `283` | `283` | Ocho cables, cuánto valen, y correrlos todos juntos |
| Trucos con bits | `292` | `288` | En Rust, los cables de una foto, y cuántos son distintos de los de otra; en Go, un mensaje que pasa por la llave |
| Traducir una dirección | `293` | `293` | Caminar por la memoria, con páginas grandes o chicas |
| Un mapa de cuatro pisos | `299` | `301` | Un renglón por vez. En Go se cuentan las lecturas |
| Recordar lo buscado | `304` | `304` | Qué página se pide. En Rust, cada una tiene su gancho; en Go, se va la más vieja |
| Permisos y fallas | `309` | `312` | Los papeles de la página, quién la quiere y para qué, y la nota que queda. En Go también se ejecuta |
| Memoria virtual | `313` | `317` | En Rust, escribir en la memoria reservada; en Go, usar páginas que se traen de a varias |
| ¿A quién sacar? | `318` | `319` | A quién sacar cuando no hay lugar. En Rust se ve la última vez de cada una; en Go, lo que viene |
| Repartir la memoria | `323` | `324` | Pedir lugares seguidos y sacar lo que molesta. Go dice el motivo |
| Una computadora adentro de otra | `328` | `329` | Una página que pasa por dos mapas. En Go, algunas no llegan |
| La MMU completa | `337` | `337` | Un pedido que pasa por los recuerdos, el mapa, el kernel y los permisos. En Go hay dos programas |

## Las de las primeras estructuras

«Listas» ya tenía la suya desde el rediseño: preguntar de a uno por un ticket (`162`, en los dos lenguajes).

| Tema | Rust | Go | Qué se toca |
| --- | --- | --- | --- |
| Pilas | `166` | `164` | En Rust, abrir y cerrar muñecas rusas; en Go, abrir páginas y volver atrás |
| Colas | `171` | `172` | En Rust, la ronda de la papa caliente; en Go, dos canastos que hacen una cola |
| Hashing | `176` | `177` | En Rust, mudar las claves a una tabla del doble; en Go, con cuántos casilleros se reparten mejor los socios |

## Las de árboles

| Tema | Rust | Go | Qué se toca |
| --- | --- | --- | --- |
| Árbol binario | `182` | `181` | En Rust, quién llega a la guardia, y hasta dónde sube; en Go, qué carpeta se anota primero en la pila |
| Árbol de búsqueda | `183` | `186` | En Rust, adivinar un número por el medio o desde el principio; en Go, bajar por la agenda hasta un lugar vacío |
| Balancear | `189` | `192` | En Rust, colgar varillas de un móvil; en Go, pintar carteles hasta que se cumplan las dos reglas |
| Skip list | `196` | `195` | En Rust, viajar cambiando de línea; en Go, tirar la moneda de cada piso |
| B-Tree y B+Tree | `201` | `202` | En Rust, guardar fichas hasta que un cajón se parta; en Go, leer páginas hasta donde haga falta |
| Tries | `204` | `206` | En Rust, guardar palabras que empiezan igual; en Go, escribir de a una letra |
| Merkle | `212` | `211` | En Rust, bajar hasta el pedazo distinto; en Go, subir hasta la raíz con las vecinas |
| Los árboles de las criptomonedas | `213` | `215` | En Rust, cambiar un bloque y arreglar los que siguen; en Go, las puertas de una cuenta |

## Las de punteros

Una por tema y por lenguaje. En los dos, el mismo problema se cuenta distinto, y la escena también.

| Tema | Rust | Go | Qué se toca |
| --- | --- | --- | --- |
| ¿Dónde vive un dato? | `218` | `218` | Seguir los papeles de una calle. En Go, hasta el que dice 0 |
| Prestar, mover y compartir | `223` | `223` | En Rust, dar o prestar una lista, y quién puede usarla después; en Go, copiar la ficha o pedir lugares nuevos, y qué le pasa a la receta |
| Una cadena de verdad | `231` | `232` | En Rust, pasar los eslabones de una cadena a otra; en Go, la carrera de la tortuga y la liebre |
| Un árbol con punteros | `237` | `237` | En Rust, rotar un árbol; en Go, quién sube al lugar del que se fue |
| Compartidos y peligrosos | `239` | `241` | En Rust, quién entra a mirar y quién a cambiar; en Go, qué ventana se usa |

## Reglas

- **Deja probar, y también equivocarse.** Una escena no corrige: cuenta qué pasó.
- **No da la solución.** Muestra qué tiene que pasar, y no cómo se escribe. Tampoco contesta la predicción del ejercicio: hay que tocar algo para verlo y, si se puede, con otros datos.
- **Habla con las palabras del ejercicio.** «Casa» en Rust, «casillero» y «dirección» en Go, y los valores como los escribe cada lenguaje.
- **Llega aparte.** Las escenas viajan en su propio módulo ([ADR 0013](../../docs/adr/0013-escenas-aparte.md)). Mientras no está, se ve el dibujo del tema.
- **No guarda nada.** Al salir, vuelve a empezar, y no cuenta como progreso.
- **Se usa sin mirar el dibujo.** Todo lo que se toca es un botón, y lo que pasó se anuncia con un texto. El dibujo repite, y no agrega. Ningún botón se deshabilita: si algo no se puede, la escena dice por qué. Y cuando cambia lo que se eligió, no queda a la vista la respuesta anterior.

## Qué no cambia

Los ejercicios, sus textos, sus pruebas y lo que se guarda.

## Cómo se comprueba

- Vitest prueba qué contesta cada escena, y que cada tema DIY tenga una por lenguaje.
- `qa/e2e/specs/lab-playgrounds.spec.ts` las usa con el teclado, a 360 px, y mira que no se guarde nada. También comprueba que, sin ese módulo, el ejercicio se abra igual.
