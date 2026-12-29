# E5 · DIY: de un bit a una MMU

**Creada**: 2026-12-29

**Estado**: recorrido aprobado por el usuario el 2026-12-29, y ampliado por él ese mismo día. Entregados: Bits y Trucos con bits

**Extiende a**: [`033-e4-diy-kernel`](../033-e4-diy-kernel/spec.md) y, a través de ella, [`031-e3-diy-estructuras`](../031-e3-diy-estructuras/spec.md) y [`029-e2-contenido-esenciales`](../029-e2-contenido-esenciales/spec.md). Valen su tono, sus temas de cinco ejercicios por lenguaje, sus apartes y su forma de comprobar cada tema.

## Intención

Que quien terminó el camino al kernel construya, pieza por pieza, la unidad que traduce direcciones, y entienda todo lo que se apoya en ella: la memoria virtual, la paginación y las máquinas virtuales. El usuario lo pidió con «todos los tópicos que toque», y pidió también enseñar las operaciones con bits «desde versión gateando hasta profesional», con máscaras.

## Los temas

Van al final de la sección `essentials`, en este orden. Cada uno supone los anteriores, y usa lo que ya se armó.

| Tema | Gatear | Caminar | Correr |
| --- | --- | --- | --- |
| DIY · Bits (`283` a `287`) | Dividir y multiplicar corriendo cables en Rust; leer un número escrito con cables en Go | Prender y preguntar por uno; un error por reparar: apagar una luz dándola vuelta, y sacar una figurita restando | Máscaras: sacar un dato de un número que lleva varios, y cambiarlo sin tocar los otros |
| DIY · Trucos con bits (`288` a `292`) | Contar los prendidos en pocas vueltas en Rust; cifrar con la misma cuenta que descifra en Go | Alinear una dirección en Rust y el cable de paridad en Go; un error por reparar: encontrar al que no tiene pareja, y un número leído al revés | Buscar un lugar libre de a 64 y la imagen más parecida en Rust; recorrer todas las combinaciones y comparar dos conjuntos en Go |

Los que siguen suman su fila al entregarse:

1. **Traducir una dirección:** la página y el lugar, el tamaño de página y un renglón de la tabla.
2. **Un mapa de cuatro pisos:** recorrerlo, armarlo, soltarlo y el atajo de las páginas grandes.
3. **Recordar lo buscado:** la TLB, con sus aciertos, sus fallos y a quién reemplazar, también por turnos.
4. **Permisos y fallas:** leer, escribir y ejecutar, y qué hacer con cada falla.
5. **Memoria virtual:** el mundo de cada programa, reservar sin gastar, archivos en memoria, la pila que crece y el disco de repuesto.
6. **¿A quién sacar?:** paginación, por llegada, por turnos y por uso, y qué pasa cuando la máquina no da más.
7. **Repartir la memoria:** partir y juntar bloques, y los huecos que quedan.
8. **Una computadora adentro de otra:** virtualización, traducir dos veces y repartir el procesador.
9. **La MMU completa:** todo junto.

## Qué es propio de estos temas

- **Un bit se sigue llamando cable.** Es la palabra que usa todo el camino al kernel. «Bit» y «máscara» se presentan como el nombre que van a encontrar afuera.
- **Los operadores se presentan de a uno.** `>>`, `<<`, `&`, `|`, `^`, `!` y `&^` entre números no aparecen antes de Bits, y cada lenguaje explica su precedencia donde hace falta.
- **No repite lo que ya hay.** Las secciones `268` a `272` tratan páginas, marcos, un mapa de dos pisos, copiar al escribir y el algoritmo del reloj, y las `115`, `116` y `119`, traducción, invalidación y turnos en un nivel más alto. Estos temas usan otras situaciones, otras funciones y otras pruebas.

## Queda fuera

- Código del generador, la API, el ejecutor o la plantilla del harness, y los ejercicios ya publicados.
- La caché de datos del procesador, salvo para comparar.
