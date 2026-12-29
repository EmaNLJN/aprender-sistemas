# E5 · DIY: de un bit a una MMU

**Creada**: 2026-12-29

**Estado**: recorrido aprobado por el usuario el 2026-12-29, y ampliado por él ese mismo día. Entregados: Bits, Trucos con bits, Traducir una dirección, Un mapa de cuatro pisos, Recordar lo buscado, Permisos y fallas, Memoria virtual, ¿A quién sacar?, Repartir la memoria, Una computadora adentro de otra y La MMU completa

**Extiende a**: [`033-e4-diy-kernel`](../033-e4-diy-kernel/spec.md) y, a través de ella, [`031-e3-diy-estructuras`](../031-e3-diy-estructuras/spec.md) y [`029-e2-contenido-esenciales`](../029-e2-contenido-esenciales/spec.md). Valen su tono, sus temas de cinco ejercicios por lenguaje, sus apartes y su forma de comprobar cada tema.

## Intención

Que quien terminó el camino al kernel construya, pieza por pieza, la unidad que traduce direcciones, y entienda todo lo que se apoya en ella: la memoria virtual, la paginación y las máquinas virtuales. El usuario lo pidió con «todos los tópicos que toque», y pidió también enseñar las operaciones con bits «desde versión gateando hasta profesional», con máscaras.

## Los temas

Van al final de la sección `essentials`, en este orden. Cada uno supone los anteriores, y usa lo que ya se armó.

| Tema | Gatear | Caminar | Correr |
| --- | --- | --- | --- |
| DIY · Bits (`283` a `287`) | Dividir y multiplicar corriendo cables en Rust; leer un número escrito con cables en Go | Prender y preguntar por uno; un error por reparar: apagar una luz dándola vuelta, y sacar una figurita restando | Máscaras: sacar un dato de un número que lleva varios, y cambiarlo sin tocar los otros |
| DIY · Trucos con bits (`288` a `292`) | Contar los prendidos en pocas vueltas en Rust; cifrar con la misma cuenta que descifra en Go | Alinear una dirección en Rust y el cable de paridad en Go; un error por reparar: encontrar al que no tiene pareja, y un número leído al revés | Buscar un lugar libre de a 64 y la imagen más parecida en Rust; recorrer todas las combinaciones y comparar dos conjuntos en Go |
| DIY · Traducir una dirección (`293` a `297`) | Partir una dirección en página y lugar, y volver a juntarla | Una lectura que pisa dos páginas en Rust, y cuántas veces se cambia de página en Go; un error por reparar: una plantilla con un solo agujero, y un corrimiento de 4096 lugares | El tamaño de página y un renglón con sus permisos en Rust; cuánto pesa un mapa y leer a través de uno guardado en la memoria en Go |
| DIY · Un mapa de cuatro pisos (`298` a `302`) | Los cuatro números que hay adentro de una dirección | Recorrer las tablas en Rust y contar cuántas hacen falta en Go; un error por reparar: los cables en el orden equivocado, y una tabla que se suelta con una vecina adentro | Armar el mapa sobre la marcha y las páginas grandes en Rust; contar las lecturas y compartir la mitad del kernel en Go |
| DIY · Recordar lo buscado (`303` a `307`) | Buscar en unos pocos recuerdos, y cuánto se gana con uno solo | Un lugar para cada página en Rust, y sacar a la más vieja en Go; un error por reparar: los recuerdos de otro programa, y un «no está» que se anota | Reemplazar por turnos y avisarles a los demás núcleos en Rust; sacar a la que hace más que no se usa y etiquetar por programa en Go |
| DIY · Permisos y fallas (`308` a `312`) | Qué páginas son peligrosas, y qué permiso necesita cada parte de un programa | Leer la nota de una falla en Rust, y el seguro del kernel en Go; un error por reparar: un permiso que falta en un piso de arriba, y comparar la nota entera | Las marcas de uso y el juez de las fallas en Rust; guardar sólo lo que cambió y la aduana de la MMU en Go |
| DIY · Memoria virtual (`313` a `317`) | Lo que un programa pide contra lo que gasta, y lo que comparten varios | La pila que crece hasta su trampa en Rust, y pedir de a páginas en Go; un error por reparar: la ventana a la mitad de un archivo, y el campo de un puntero nil | El disco de repuesto y más memoria de la que hay en Rust; zonas privadas y compartidas, y leer por adelantado, en Go |
| DIY · ¿A quién sacar? (`318` a `322`) | La que hace más que no se usa, y la que menos se usó | La que sale más barata en Rust, y la regla perfecta en Go; un error por reparar: un uso que no se anota, y un candidato que no se puede sacar | La anomalía de Belady y cuántos programas entran sin ahogarse en Rust; envejecer con bits y las dos listas en Go |
| DIY · Repartir la memoria (`323` a `327`) | El primer hueco donde entra, y reusar lo que volvió | Medidas que se duplican en Rust, y lugar libre que no sirve en Go; un error por reparar: juntar tres huecos seguidos, y soltar dos veces lo mismo | El compañero de cada mitad y un repartidor completo en Rust; juntar los huecos y una fila por tamaño en Go |
| DIY · Una computadora adentro de otra (`328` a `332`) | Traducir dos veces, y correr cada memoria a su lugar | Quién atiende cada falla en Rust, y un mapa con las dos cuentas hechas en Go; un error por reparar: contar las lecturas de una traducción doble, y confundir página con marco | Simular las órdenes del kernel invitado y repartir el procesador entre máquinas en Rust; el globo y mudar una máquina prendida en Go |
| DIY · La MMU completa (`333` a `337`) | Traducir con permisos y motivo, y crear las tablas que hacen falta | Preparar el mundo de un programa en Rust, y páginas grandes en Go; un error por reparar: un marco que se suelta mientras otro programa lo usa, y la marca de escritura que no llega al mapa | La última copia y la MMU entera en Rust; sacar una página sin romper nada y dos programas en la misma memoria en Go |

## Qué es propio de estos temas

- **Un bit se sigue llamando cable.** Es la palabra que usa todo el camino al kernel. «Bit» y «máscara» se presentan como el nombre que van a encontrar afuera.
- **Los operadores se presentan de a uno.** `>>`, `<<`, `&`, `|`, `^`, `!` y `&^` entre números no aparecen antes de Bits, y cada lenguaje explica su precedencia donde hace falta.
- **No repite lo que ya hay.** Las secciones `268` a `272` tratan páginas, marcos, un mapa de dos pisos, copiar al escribir y el algoritmo del reloj, y las `115`, `116` y `119`, traducción, invalidación y turnos en un nivel más alto. Estos temas usan otras situaciones, otras funciones y otras pruebas.

## Queda fuera

- Código del generador, la API, el ejecutor o la plantilla del harness, y los ejercicios ya publicados.
- La caché de datos del procesador, salvo para comparar.
