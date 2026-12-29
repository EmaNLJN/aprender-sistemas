# E3 · DIY: estructuras de datos hechas a mano

**Creada**: 2026-12-28

**Estado**: diseño aprobado por el usuario el 2026-12-28. Los cuatro primeros temas, entregados; de los árboles, Árbol binario, Árbol de búsqueda, Balancear, Skip list, B-Tree, Tries, Merkle y Los árboles de las criptomonedas; de los punteros, los cinco

**Extiende a**: [`029-e2-contenido-esenciales`](../029-e2-contenido-esenciales/spec.md). Valen su recorrido de una etapa, sus compuertas, lo que nunca cambia y sus criterios de revisión, salvo lo que dice «En qué se aparta de E2».

## Intención

Que quien terminó «Repetir» construya con sus manos las estructuras de datos clásicas y entienda **por qué existe cada una**. Cada tema va de gatear a correr: primero la versión más tonta, después dónde duele, y recién ahí la buena idea. Lo que mejora se ve en un número que cuenta el propio alumno (pasos, movimientos o copias), nunca en segundos.

El tono es el de un tutor que acompaña: explica cada cosa nueva la primera vez que aparece, y pregunta antes de contestar.

## Los temas

Cada tema tiene cinco ejercicios por lenguaje. Van al final de la sección `essentials` y en este orden. Cada uno supone los anteriores.

| Tema | Gatear | Caminar | Correr |
| --- | --- | --- | --- |
| DIY · Listas (`158` a `162`) | Un valor por su lugar, desde 0 | Recorrerla; un error que el compilador no ve; el mejor hasta ahora | Buscar uno por uno y contar cuánto costó |
| DIY · Pilas (`163` a `167`) | Meter cada plato abajo y volver a poner todos | Apilar arriba; un error por reparar; cerrar en el orden contrario al de abrir | Agrandar la caja al doble, contando las copias |
| DIY · Colas (`168` a `172`) | Todos dan un paso cuando sale uno | Un cartel que dice quién sigue; un error por reparar; la ronda | Una cola con dos pilas, y su costo por persona |
| DIY · Hashing (`173` a `177`) | De buscar uno por uno, que ya midió Listas, a un lugar para cada número | Un cajón según el resto, y qué pasa si dos caen en el mismo; un error por reparar | Mudarse a una tabla más grande y medir si el hash reparte bien |
| DIY · Árbol binario (`178` a `182`) | Un árbol guardado en una lista: subir hasta la raíz con una cuenta | Quiénes no tienen a nadie abajo, un error por reparar; armar el árbol de abajo hacia arriba | Recorrerlo entero con una pila, y ordenar por prioridad subiendo sólo una rama |
| DIY · Árbol de búsqueda (`183` a `187`) | Descartar la mitad en cada paso, contando los intentos | Buscar en una lista ordenada, un error por reparar; bajar por el árbol a la izquierda o a la derecha | Agregar sin mover a nadie, y medir qué pasa si todo llega ordenado |
| DIY · Balancear (`188` a `192`) | De tres en fila, cuál sube | Medir alturas con cada hijo anotado en una lista; la regla de los AVL, un error por reparar | Una rotación, y las dos reglas de los árboles rojo-negro |
| DIY · Skip list (`193` a `197`) | Combinar un camino rápido y uno lento | No pasarse, un error por reparar; repartir los atajos con una moneda | Buscar con tres niveles, y medir todos los viajes |
| DIY · B-Tree y B+Tree (`198` a `202`) | Contar cajones o páginas, no pasos | Cuántos niveles hacen falta; por cuál seguir, un error por reparar | Partir uno lleno, y traer todo lo que hay entre dos valores |
| DIY · Tries (`203` a `207`) | Letras en común al principio de dos palabras | Guardar el principio una sola vez; una palabra o sólo su principio, un error por reparar | Autocompletar, y juntar las letras que no dan a elegir |
| DIY · Merkle (`208` a `212`) | La huella de unos datos | Juntar huellas de a dos; dos pedazos cambiados de lugar, un error por reparar | Comprobar un solo pedazo, y encontrar cuál es distinto |
| DIY · Los árboles de las criptomonedas (`213` a `217`) | Una cadena de bloques | La transacción repetida, un error por reparar; el camino de una cuenta | La raíz de un árbol casi vacío, y cuántas huellas lleva una prueba |
| DIY · ¿Dónde vive un dato? (`218` a `222`) | La memoria dibujada como una lista: seguir un número que dice dónde está otra cosa | Leer y cambiar lo que hay en una dirección; una copia que no cambia nada, un error por reparar | Calcular dónde empieza cada dato, y por qué se cuenta desde 0 |
| DIY · Prestar, mover y compartir (`223` a `227`) | Mover una lista sin copiarla, en Rust; dos listas que comparten sus números, en Go | Un error de cada lenguaje por reparar: usar lo que ya se dio, y un `append` que pisa; lo que puede faltar, con `Option` o `nil` | Una ficha con `struct` que se cambia por su dirección, y un recorrido de una a otra |
| DIY · Una cadena de verdad (`228` a `232`) | Enganchar uno adelante sin mover a nadie | Caminarla para buscar o para agregar al final; un error por reparar: sacar algo de un préstamo en Rust, y perder el resto en Go | Darla vuelta cambiando sólo los enganches; la recursión en Rust, y descubrir un círculo en Go |
| DIY · Un árbol con punteros (`233` a `237`) | Contar nodos o pisos con una función que se llama a sí misma | Insertar en Rust y buscar en Go, eligiendo un lado; un error por reparar: un árbol que desaparece al mirarlo, y uno mal armado que pasa la revisión | Sacar todo en orden sin comparar; una rotación en Rust, y borrar un nodo con dos hijos en Go |
| DIY · Compartidos y peligrosos (`238` a `242`) | Varios dueños de un mismo dato en Rust; un tren que se recorre en los dos sentidos en Go | Cambiar algo compartido, o sacar uno del medio; un error por reparar: memoria que nadie libera, y una dirección que quedó vieja | Caminar la memoria sin red con `unsafe`, y combinar todo para mover un nodo de lugar |

## Caminos considerados

- **Temas propios en Esenciales (elegido).** Cada tema tiene su nombre en el mapa, y agregarlo al final no corre ninguna etapa ([ADR 0010](../../docs/adr/0010-esenciales-ids-y-etapas.md)). A cambio, los ejercicios difíciles llevan el nivel Esenciales, y «Un desafío para hoy» los ofrece antes que los de Inicial a quien recién empieza. Desde el 2026-12-28 el Laboratorio los muestra en su propia pestaña, DIY: lo decidió el usuario al aprobar los temas de árboles, y es sólo una forma de agrupar en la pantalla.
- **Los fáciles en Esenciales y los difíciles en los temas avanzados que ya existen.** Cada ejercicio lleva su nivel, pero la historia de cada estructura queda cortada.
- **Una sección nueva.** Pide código en el generador, la API y el front. El usuario pidió sólo ejercicios categorizados.

## En qué se aparta de E2

- **Usa colecciones.** Listas presenta `&[T]` y `usize` en Rust, y `[]T` y `range` sobre una lista en Go. Pilas suma `Vec` con `push` y `pop` en Rust, y `append` y `[:n]` en Go. Colas suma `to_vec` y el rango que no empieza en 0 en Rust, y `[n:]` en Go. Hashing suma `vec![x; n]` en Rust y `make` en Go, escribir en un lugar de la lista y el resto con `%`. Árbol binario suma `swap` en Rust y el `for` que cuenta hacia atrás en Go. Árbol de búsqueda suma comparar textos con `<` en Go. Balancear suma guardar un árbol en dos listas, con el lugar de cada hijo, y entregar dos cosas juntas en Go. Skip list suma usar una función desde otra. B-Tree suma una lista de listas. Tries presenta las letras sueltas: `char` en Rust, y un texto por lugares en Go. Inicial las aplica después. En esos temas siguen afuera los structs, los métodos propios, `Option`, los punteros y los genéricos.
- **Punteros, en cinco temas.** El recorrido lo aprobó el usuario el 2026-12-28: ¿Dónde vive un dato?; Prestar, mover y compartir; Una cadena de verdad; Un árbol con punteros; y Compartidos y peligrosos. El primero presenta `&x` y `*p` en los dos lenguajes, `&mut` en Rust y las funciones que cambian algo sin entregarlo. Las pruebas guardan una variable, pasan su dirección y miran cómo quedó. El segundo presenta en Rust mover un `Vec`, `Option`, `return`, `struct` y `while let`, y en Go los `struct`, `nil` y qué comparten dos listas; su `reparar` de Rust enseña E0382. El tercero presenta en Rust `Box`, `type`, `if let`, `take` y la recursión, y en Go `&T{…}`; su `reparar` de Rust enseña E0507. El cuarto presenta la recursión en Go y pasar una lista prestada de llamada en llamada. El quinto presenta en Rust `Rc`, `RefCell`, `Weak`, `-=` y `unsafe`, y en Go el doble enlace y el paquete `unsafe`, que se suma al caché de la imagen de Go (`backend/executor/images/go/warm/main.go`). Los ejercicios traen hechas las funciones que arman y muestran la cadena, que usan las pruebas.
- **Rust presenta el `if` sin `else` como paso.** Hasta «Repetir» sólo lo usaba Go. «DIY · Listas» lo explica donde aparece.
- **Un `reparar` puede compilar.** Si el error típico de la estructura no lo ve el compilador (pasarse por uno, o sumar el lugar en vez del valor), el inicial compila y falla sus pruebas, y la consigna enseña a seguir los valores a mano.
- **En un `reparar`, ni el `pitfall` ni los mensajes de falla cuentan la solución.** El laboratorio muestra el `pitfall` antes de la primera ejecución, y después abre los mensajes de todas las pruebas que fallan.
- **Cada mensaje de falla se comprueba** con el error de alumno que describe: la prueba tiene que fallar con ese error, y el texto no dice qué valor entregó la función, porque el taller no lo muestra.

## Queda fuera

- Código del generador, la API, el ejecutor o la plantilla del harness. En el front, sólo la pestaña DIY.
- Los ejercicios ya publicados.
- El kernel, que tiene su propia spec ([`033-e4-diy-kernel`](../033-e4-diy-kernel/spec.md)), y los ejercicios de sintaxis y biblioteca estándar, que son otro ítem. Los árboles, los tries y los punteros siguen este recorrido y suman su tabla acá, tema por tema.

## Cómo se comprueba

Por tema: `npm run curriculum`, `npm test`, `npm run lint`, `npm run format:check`, el build y la red de punta a punta, Pest, la comparación con la base (nada publicado cambia), la aprobación del usuario de cada texto y, al final, la auditoría de B3 sobre el último commit.
