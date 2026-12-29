# E4 · DIY: de una compuerta a un kernel

**Creada**: 2026-12-29

**Estado**: recorrido aprobado por el usuario el 2026-12-29. Entregados: Compuertas, Una máquina que obedece, Hablar con el mundo, Quién manda, El timbre, Cada uno en su mundo, Pedir permiso y Repartir turnos

**Extiende a**: [`031-e3-diy-estructuras`](../031-e3-diy-estructuras/spec.md) y, a través de ella, [`029-e2-contenido-esenciales`](../029-e2-contenido-esenciales/spec.md). Valen su tono, sus temas de cinco ejercicios por lenguaje, sus apartes y su forma de comprobar cada tema.

## Intención

Que quien terminó los temas DIY de estructuras y punteros construya, pieza por pieza, lo más básico de una computadora y del programa que la maneja, y al final vea arrancar un kernel de verdad en una máquina virtual. Cada tema va de gatear a correr, como los anteriores.

## Los temas

Van al final de la sección `essentials`, en este orden. Cada uno supone los anteriores, y usa lo que ya se armó.

| Tema | Gatear | Caminar | Correr |
| --- | --- | --- | --- |
| DIY · Compuertas (`243` a `247`) | Una sola pieza, que se apaga con las dos entradas prendidas | Armar las demás conectándola; un error por reparar: un cable mal conectado, y un aviso que olvida | Sumar ocho columnas en Rust; restar con el circuito que suma y una ALU chiquita en Go |
| DIY · Una máquina que obedece (`248` a `252`) | Un cable que recuerda, porque su salida vuelve a entrar | Los registros en Rust y la dirección de un casillero en Go; un error por reparar: un salto que cae un paso después, y un regreso al lugar equivocado | Separar una orden en Rust y armarla en Go; una CPU chiquita que corre programas hechos de números |
| DIY · Hablar con el mundo (`253` a `257`) | Una letra en la pantalla es un número en la memoria | El cursor en Rust y un número sin `fmt` en Go; un error por reparar: renglones que se pisan al subir, y una firma buscada un lugar antes | Un controlador de teclado y la marca Multiboot en Rust; corregir un renglón y una consola entera en Go |
| DIY · Quién manda (`258` a `262`) | Unas órdenes que sólo puede dar el ring 0 | Terrenos de memoria con comienzo, largo y permisos; un error por reparar: una comparación de niveles al revés, y un pedido que termina afuera | Los números de la GDT cable por cable; en nombre de quién va un pedido en Rust, y una puerta para subir al ring 0 en Go |
| DIY · El timbre (`263` a `267`) | A dónde se salta con cada interrupción en Rust; preguntar cada tanto o esperar un timbre en Go | Guardar los registros, y atender entre dos órdenes; un error por reparar: una orden que se saltea después de una falla, y unos timbres que quedan apagados | Dormir hasta cierto tic y la triple falla en Rust; de quién fue la culpa y un despachador completo en Go |
| DIY · Cada uno en su mundo (`268` a `272`) | La misma dirección en dos programas, con páginas, marcos y mapas | Los permisos de una página en Rust, y un mapa de dos pisos en Go; un error por reparar: limpiar el marco equivocado, y una dirección que quedó recordada | Repartir marcos y dar memoria recién cuando se usa en Rust; copiar al escribir y el algoritmo del reloj en Go |
| DIY · Pedir permiso (`273` a `277`) | Un pedido es un número, y el kernel contesta otro | Revisar cada dirección en Rust y juntar letras antes de pedir en Go; un error por reparar: un número que cambia entre que se revisa y se usa, y una respuesta que nadie mira | Archivos abiertos y quien espera una tecla en Rust; permisos de archivos y un pedido completo en Go |
| DIY · Repartir turnos (`278` a `282`) | Guardar los números de un programa y poner los de otro en Rust; los cuatro estados de un programa en Go | La ronda de los que están listos en Rust, y dos sumas que se pisan en Go; un error por reparar: un programa que nunca avanza, y uno que vuelve con los números de otro | Dos que se esperan para siempre y un tic completo en Rust; una llave con su fila y varios programas en una pantalla en Go |

## El final: un kernel real

- **Dónde corre.** En la computadora de quien aprende, con QEMU. Es un paso manual, distinto de los ejercicios, que simulan la máquina con funciones y corren en el taller. La interfaz mantiene esa distinción.
- **En qué lenguaje.** Sólo en Rust, con lo mínimo de ensamblador. Un programa de Go necesita mucho más soporte para arrancar sin un sistema debajo; en Go se arman las mismas piezas, simuladas.
- **Qué se probó.** El 2026-12-29, un kernel de prueba de 192 líneas arrancó en QEMU, activó la paginación, cargó GDT, IDT y TSS, pasó a ring 3, atendió una llamada con `int 0x80` y frenó un programa que quiso escribir en la memoria del kernel.
- **Cómo se entrega.** Como un kit ZIP que se descarga desde el mapa del laboratorio, en Rust (decisión del usuario, 2026-12-29). Trae el arranque y todo lo que habla con el procesador ya hecho, un solo archivo por completar, una guía y la solución aparte, como texto.
- **Qué completa el alumno.** Seis funciones, una por etapa: la pantalla, la tabla, el timbre, las páginas, los pedidos y el tramposo. Se escriben con lo que ya usó en los ejercicios, sin `unsafe`. El kernel prueba cada una con ejemplos antes de usarla, y dice en la pantalla qué entregó y qué se esperaba: un error no termina en un reinicio mudo.
- **Qué no es.** No suma al conteo de ejercicios, no da sellos y el taller no lo revisa. Tampoco guarda nada en la cuenta.
- **Cómo se comprueba.** `qa/kernel-kit-check.ts` controla los archivos, los huecos y la guía en `npm test`. Con `--qemu` lo compila y lo arranca en cada etapa: es el control `kernel-kit` de la CI, que corre cuando el kit cambia y una vez por mes, con el último Rust estable.

## Caminos considerados

- **En la computadora del alumno, con QEMU (elegido).** No cambia la estructura del taller. A cambio, hay que instalar Rust y QEMU.
- **Dentro del taller, con un emulador en el navegador.** No se instala nada, pero suma una dependencia grande y cambia la estructura. El usuario pidió ejercicios categorizados, no cambios de estructura.
- **Sólo simulado.** Es lo más simple, y deja afuera lo que el usuario pidió: verlo correr.

## Qué es propio de estos temas

- **Las compuertas son un trato.** El primer tema pide no usar `!`, `&&`, `||` ni `if`. Las pruebas no pueden comprobarlo, y la consigna lo dice. Desde el segundo se pueden usar.
- **Rust y Go representan un cable de manera distinta.** En Rust es un `bool`; en Go, un `int` que vale 0 o 1.
- **No repite los núcleos avanzados.** Las secciones `115` a `120` y `137` ya tratan páginas, interrupciones, turnos y una PC de bolsillo en un nivel más alto. Estos temas explican lo que ellas suponen, con otras situaciones, otras funciones y otras pruebas.

## Queda fuera

- Código del generador, la API, el ejecutor o la plantilla del harness, y los ejercicios ya publicados.
- Discos, archivos, red y varios procesadores.
