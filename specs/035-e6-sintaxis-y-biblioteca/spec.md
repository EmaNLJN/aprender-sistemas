# E6 · Sintaxis y biblioteca estándar, de cero

**Creada**: 2026-12-29

**Estado**: lista de temas aprobada por el usuario el 2026-12-29. Entregados: los temas 1 a 13, de «Jugar con textos» a «Un programa entero».

**Extiende a**: [`029-e2-contenido-esenciales`](../029-e2-contenido-esenciales/spec.md). Valen sus compuertas, lo que nunca cambia y sus criterios de revisión, con los apartes de [`031-e3-diy-estructuras`](../031-e3-diy-estructuras/spec.md) sobre los `reparar` y los mensajes de falla.

## Intención

Que quien terminó las cuatro etapas de Esenciales aprenda lo que tiene cada lenguaje, y lo que ya trae hecho, antes de meterse con las estructuras de los DIY o con el recorrido. El usuario lo pidió así: «agrega más ejercicios para aprender características de ambos lenguajes, tanto sintaxis como sus standard library».

Hasta ahora, ninguno de los 200 ejercicios de Esenciales de cada lenguaje escribía un método, ordenaba una lista con la biblioteca ni procesaba un texto. El recorrido los toca, y supone mucho más.

## Los temas

Son temas de cinco ejercicios por lenguaje, como los de los DIY, y cada uno va de gatear a correr. En la pestaña Esenciales aparecen a continuación de «Repetir»: su `topicId` no lleva la marca de los DIY.

| Tema | Gatear | Caminar | Correr |
| --- | --- | --- | --- |
| Jugar con textos (`338` a `342`) | Armar un texto con partes que cambian | Recorrer, cortar y limpiar; un error por reparar: contar o cortar bytes en lugar de letras | Un detector de palíndromos en Rust; correr las letras de un mensaje en Go |
| Del texto al número, y al revés (`343` a `347`) | Leer un número, y tener un plan si no se puede | Mostrar con medidas fijas; un error por reparar: los ceros de una hora en Rust, y un número que se ve como letra en Go | Sumar lo que se entiende y separar los miles en Rust; ida y vuelta entre texto y segundos en Go |
| Listas con ayuda (`348` a `352`) | Preguntarle a una lista si algo está, y dónde | Ordenar, cortar y resumir; un error por reparar: repetidos que no son vecinos en Rust, y ordenar la lista de otro en Go | Mirar de a dos y de a pedazos en Rust; insertar en orden y unir sin repetidos en Go |
| Buscar por nombre (`353` a `357`) | Buscar por una clave que puede no estar | Contar con un mapa; un error por reparar: un valor que pisa al anterior en Rust, y un mapa nil en Go | Un conjunto y un índice en Rust; borrar, y recorrer siempre en el mismo orden, en Go |
| Tus propios tipos (`358` a `362`) | Juntar en un tipo lo que va junto | Métodos que miran; un error por reparar: un préstamo que no deja cambiar en Rust, y una copia que se lleva el cambio en Go | Crear, cambiar y cuidar las reglas del tipo |
| Una cosa, o la otra (`363` a `367`) | Un tipo con una lista fija de valores | Decidir mirando más de una cosa; un error por reparar: un caso nuevo que nadie decidió en Rust, y un valor vacío peligroso en Go | Opciones con datos y máquinas de estados |
| Cuando algo sale mal (`368` a `372`) | Entregar un error que explica | Pasarlo con contexto; un error por reparar: abrir sin mirar en Rust, y no reconocer un error envuelto en Go | Errores con nombre y datos, que dicen qué renglón está mal |
| Funciones que se pasan (`373` a `377`) | Darle una regla a una función que cuenta | Recibir una función y usarla; un error por reparar: una variable que desaparece en Rust, y una cuenta compartida sin querer en Go | Ordenar con varios criterios; insistir en Rust y cerrar pase lo que pase en Go |
| La cinta transportadora (`378` a `382`) | Pasar por una lista sin escribir el recorrido | Encadenar pasos; un error por reparar: una cinta que nadie mueve en Rust, y una que no sabe parar en Go | Numerar, saltear, cortar y resumir en Rust; colar y cortar cintas sin fin en Go |
| Un contrato para muchos (`383` a `387`) | Dos tipos distintos que cumplen el mismo contrato | Los contratos de la biblioteca; un error por reparar: un orden que nadie revisó en Rust, y un método que fmt no encuentra en Go | Funciones para cualquier tipo, y tipos distintos en una misma lista |
| Leer, escribir y medir el tiempo (`388` a `392`) | Escribir en el lugar que elige quien llama | Leer de a un renglón; un error por reparar: el Enter que quedó pegado en Rust, y un tiempo sin unidad en Go | Medir y conversar en Rust; el calendario y JSON en Go |
| Varias cosas a la vez (`393` a `397`) | Poner a trabajar a otro, y esperarlo | Repartir entre varios; un error por reparar: un dato que se fue con el hilo en Rust, y una cuenta que no esperó en Go | Canales, y un dato compartido bajo llave |
| Un programa entero (`398` a `402`) | Entender una orden, o decir que no se entendió | Los datos y sus reglas; un error por reparar: el número que nadie había probado en Rust, y los nombres de dos palabras en Go | Mostrar, y juntar las partes en un programa que conversa |

## Qué es propio de estos temas

- **Suponen sólo las cuatro etapas de Esenciales** (`138` a `157`) y los temas anteriores de este camino. Un alumno los puede hacer antes que cualquier DIY, y ningún texto cita uno.
- **Presentan la biblioteca con su nombre.** Cada función nueva se explica donde aparece, y la fuente enlaza su documentación oficial.
- **En Go, el taller trae los paquetes.** Cada ejercicio declara los suyos en `imports`, y el editor no los muestra. El primero lo cuenta. Como un paquete sin usar no compila, el inicial los usa todos.
- **Van en tandas.** El usuario aprobó el 2026-12-29 publicar varios temas aprobados en un mismo PR, porque la auditoría revisa el currículo entero aunque cambie uno solo.

## Queda fuera

- Código del generador, la API o la plantilla del harness, y los ejercicios ya publicados.
- Dependencias externas: todo sale de la biblioteca estándar.
