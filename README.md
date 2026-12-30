# Taller · Rust y Go

Una guía y laboratorio en español para aprender construyendo: **884 ejercicios originales, 442 de Rust y 442 de Go**, un Atlas de 32 temas, una campaña de ocho mundos y **25 talleres de Sistemas con 50 núcleos programables**. Conserva el recorrido, la biblioteca de 15 recursos, las notas y 12 misiones de proyecto externo.

Los 50 núcleos de Sistemas forman parte de los 884 ejercicios. Cada lenguaje tiene 305 ejercicios de Esenciales, para quien nunca programó (los últimos 40 son desafíos), 100 ejercicios del recorrido, 12 desafíos nuevos de campaña y 25 núcleos de Sistemas. Los modelos visuales y las etapas manuales complementan esos ejercicios; no aumentan el conteo.

## Levantar con Docker

Necesitás Docker con Docker Compose. Con `make`, desde esta carpeta, la primera vez es:

```sh
make env
make sandbox-images
make up
```

`make down` lo detiene, y `make help` lista el resto: la vista previa, los checks, los E2E y las pruebas de la API. Lo que sigue explica qué corre cada paso.

La primera vez, desde esta carpeta, creá el archivo `.env` con los secretos de la API y de MySQL:

```sh
sh backend/api/scripts/init-env.sh
```

El script agrega `APP_KEY`, `MYSQL_ROOT_PASSWORD`, `LOG_HMAC_KEY`, `EXECUTOR_TOKEN` y la contraseña de cada usuario de MySQL (`APP_DB_PASSWORD`, `RUNS_DB_PASSWORD`, `MAIL_DB_PASSWORD`, `MIGRATE_DB_PASSWORD`, `BACKUP_DB_PASSWORD` y `AUDIT_DB_PASSWORD`), aleatorios, sin tocar lo que el archivo ya tenga. También agrega `EXECUTOR_DOCKER_GID`, el grupo del socket de Docker con el que el ejecutor crea los sandboxes. Si el socket no está en `/var/run/docker.sock`, indicá su ruta con `DOCKER_SOCKET=<ruta>`. Sin socket, el script falla y no deja la variable vacía. Un `.env` creado antes de los usuarios por servicio necesita correr el script otra vez, porque Compose exige esas variables; `MYSQL_PASSWORD` ya no se usa. `.env` queda fuera de Git y de las imágenes.

El código del alumno corre en dos imágenes de sandbox, una de Rust y otra de Go, que Compose no construye con el resto. Sin ellas, el ejecutor no arranca. Construilas la primera vez y reconstruilas al menos una vez por semana: el caché precalentado de Go se recorta a los cinco días sin uso (ADR 0005).

```sh
docker compose --profile sandbox-images build
```

Después:

```sh
docker compose up --build -d --wait
```

Abrí **http://localhost:8080/#sistemas**. No se entra sin cuenta: creá la tuya como explica [Cuentas](#cuentas). También podés entrar por `#campana`, `#laboratorio` o `#atlas`. Compose construye la web, el editor, las animaciones y el generador de kits ZIP con Node en una etapa de construcción, y los sirve con Nginx dentro del contenedor. La primera construcción necesita internet: baja las dependencias de npm y, de `nginx.org`, el módulo que pide el certificado en el modo público. También levanta la API Laravel (PHP-FPM), MySQL y un servicio que aplica las migraciones, importa el contenido del currículo a la base y termina; si falla, PHP no arranca. Para las ejecuciones levanta el ejecutor (`executor`), que crea un contenedor de sandbox por ejecución, y un worker de la cola `runs` por cada lugar del ejecutor (`worker-runs`, cuatro por omisión, según `EXECUTOR_MAX_CONCURRENT`). Nginx pasa `/api/` a la API en el mismo origen, y **http://localhost:8080/api/up** responde si arrancó. En la PC anfitriona sólo necesitás Docker y Compose: no hace falta instalar Python, Node, PHP ni un servidor web. La primera construcción descarga las imágenes y las dependencias, también las de Node de la etapa que genera el contenido de la API. Las siguientes aprovechan la caché.

Para detenerlo:

```sh
docker compose down
```

Todos los comandos de `docker compose` leen `.env`: sin los secretos, hasta `down` se niega a correr. `down` conserva la base, que vive en el volumen `taller-rust-go_mysql-data`; `docker compose down -v` la borra. MySQL toma las contraseñas al crear ese volumen: cambiarlas después en `.env` no cambia las de la base.

Para usar otro puerto, agregá `TALLER_PORT=8090` al `.env` y ejecutá el mismo comando. El puerto se publica solo en tu equipo (127.0.0.1); MySQL (3306) y PHP-FPM (9000) no se publican. Compose crea redes propias: `edge`, la única con salida, para Nginx; `web`, interna, entre Nginx y PHP; `app`, interna, entre PHP y MySQL (Nginx no llega a MySQL); `sandbox`, interna, entre los workers de ejecuciones y el ejecutor, que no publica puertos ni llega a MySQL, y `testing`, interna, para `npm run api:test`. Las imágenes base están fijadas por digest para reproducir esta entrega.

La imagen de la API genera su propio `curriculum.json` y `curriculum.meta.json` con el mismo generador que usa el front, y el servicio de migraciones los importa. Para que la base registre el commit del contenido, pasalo al construir: `CONTENT_SOURCE_COMMIT=$(git rev-parse HEAD) docker compose up --build -d --wait`; sin él queda nulo y el import lo avisa.

Para desplegar una versión nueva sin cortar el servicio si fallan las migraciones o el import, usá `sh backend/api/scripts/deploy.sh`: construye las imágenes, corre las migraciones y el import con la nueva y recién entonces reemplaza PHP, el ejecutor y sus workers; si fallan, el PHP anterior sigue sirviendo. Con `docker compose up --build`, Compose detiene el PHP anterior antes de esperar a las migraciones. `sh backend/api/scripts/deploy-check.sh` comprueba ese comportamiento contra el stack.

## Publicarlo en internet

El taller se puede publicar desde un equipo propio, con tu dominio, HTTPS automático y respaldos cifrados. Es un modo aparte, que se maneja con `sh docker/public.sh`: seguí [`docs/operacion-publica.md`](docs/operacion-publica.md).

## Aprender en el taller

1. Elegí Rust o Go. En **Campaña** seguís mundos con requisitos; en **Laboratorio** podés explorar Esenciales, DIY, Inicial, Intermedio, Avanzado y Experto libremente. Si nunca programaste, empezá por Esenciales. **DIY** sigue desde ahí: construís a mano las estructuras de datos clásicas, de la versión más tonta a la que se usa de verdad.
2. En **Descubrí**, explorá el concepto, el porqué, la predicción y los modelos interactivos disponibles.
3. En **Experimentá**, editá código real y ejecutá los tres casos. Abrí cada resultado para ver por qué se prueba. Podés inventar un caso adicional.
4. Pedí pistas progresivas cuando te hagan falta. Ver una solución queda identificado como práctica asistida.
5. En **Explicá**, escribí tu razonamiento, probá una variante y elegí un repaso a 1, 3 o 7 días.

El filtro **Clásicos y sistemas · 25** muestra los 25 desafíos agregados a cada lenguaje. Incluyen reglas numéricas, texto y codificación, estructuras de datos, parsers y mini sistemas. Se distribuyen por dificultad; sus IDs 76–100 conservan el progreso de los 75 anteriores.

Una sesión posible: 3 minutos de predicción, 12 de código y 5 de explicación. Si ya entendés un tema, saltá a una reparación o a una misión de proyecto. Los puntos registran práctica, no certifican dominio.

## Sistemas: experimentar y construir

Elegí un taller, observá una transición en el modelo y predecí qué va a pasar. Cambiá el escenario para encontrar un contraejemplo. Después implementá su núcleo en Rust o Go y ejecutá las pruebas con el revisor del laboratorio.

Cada taller tiene tres sellos, guardados por lenguaje:

- **Observación:** completar sus tres objetivos conceptuales mediante acciones del modelo, como provocar un fallo de página o comparar dos rutas. Abrir la página o repetir clics no alcanza.
- **Código:** obtener un resultado real que apruebe los tres casos del núcleo.
- **Predicción:** responder correctamente la pregunta y leer su explicación.

Los sellos obtenidos se conservan al volver a practicar. Las cuatro etapas de **Convertirlo en un proyecto** son una lista manual con criterios de comprobación; marcarla o escribir una nota no equivale a aprobar código. El modelo es una simulación original con reglas explícitas: sus dibujos no ejecutan el programa que escribís en el editor.

| Grupo | Taller / concepto | Núcleo Rust y Go |
| --- | --- | --- |
| Máquina · 9 | Caché LRU y trazas de acceso | 113 |
| Máquina | Allocator, huecos y coalescencia | 114 |
| Máquina | MMU, páginas y permisos | 115 |
| Máquina | TLB e invalidación | 116 |
| Máquina | Máquina virtual e instrucciones | 117 |
| Máquina | Pila de llamadas y frames | 118 |
| Máquina | Planificador round-robin | 119 |
| Máquina | Interrupciones, máscaras y ACK | 120 |
| Máquina | PC de bolsillo: CPU, TLB, RAM, faults y timer | 137 |
| Infraestructura · 8 | WAL y recuperación tras un apagón | 121 |
| Infraestructura | LSM, versiones y tombstones | 122 |
| Infraestructura | Réplicas y quórums | 123 |
| Infraestructura | Relojes lógicos de Lamport | 124 |
| Infraestructura | Fragmentos, orden y duplicados de red | 125 |
| Infraestructura | Backpressure y buffer circular | 126 |
| Infraestructura | Balanceo, salud y límites de carga | 127 |
| Infraestructura | Sharding y anillo de hash | 128 |
| Gráficos y juegos · 8 | Transformaciones afines y orden de matrices | 129 |
| Gráficos y juegos | Rasterización de líneas con Bresenham | 130 |
| Gráficos y juegos | Rayos, círculos y superficie más cercana | 131 |
| Gráficos y juegos | BFS, A* y rutas con distintos costos | 132 |
| Gráficos y juegos | Colisiones AABB y rebotes con paso fijo | 133 |
| Gráficos y juegos | Autómata celular de Conway | 134 |
| Gráficos y juegos | Polinomios, Horner y derivada simbólica | 135 |
| Gráficos y juegos | Juego de fichas con minimax / negamax | 136 |

Por ejemplo, el núcleo 129 corresponde a `rust-129` y `go-129`. Los proyectos van desde fenómenos pequeños hasta conexiones entre varios componentes. La PC de bolsillo integra un CPU y un proceso con memoria paginada e interrupciones inyectadas manualmente; no emula una arquitectura comercial ni arranca un sistema operativo. El taller WAL tampoco implementa una base de datos SQL completa. Cada modelo explica sus límites y enlaza fuentes para continuar.

**Descargar kit ZIP** exporta el borrador actual, los tres casos del núcleo y tu caso adicional si existe. Incluye una guía con las cuatro etapas, tu nota y una solución de apoyo como archivo `.txt`, que no se compila automáticamente. El ZIP se genera en el navegador con `fflate`, sin subir archivos a otro servidor.

El kit de Rust incluye `Cargo.toml` y `src/lib.rs`; usá Rust estable compatible con edición 2024 y ejecutá `cargo test`. El de Go incluye `go.mod` y `exercise_test.go`; usá Go 1.23 o posterior y ejecutá `go test -v ./...`. No requieren dependencias de terceros. Es normal que un borrador incompleto falle: el kit conserva tu trabajo y lleva el núcleo a un proyecto local, sin generar por sí solo el sistema completo.

## Herramientas para ir más allá

Estos recursos se abren fuera del taller; no están embebidos ni distribuidos con la web.

| Si querés… | Recurso y alcance |
| --- | --- |
| Construir una computadora y su cadena de herramientas desde puertas lógicas | [Nand2Tetris: herramientas oficiales](https://www.nand2tetris.org/software) y [su IDE web](https://nand2tetris.github.io/web-ide/). El curso usa la máquina Hack y sus propios lenguajes. |
| Inspeccionar instrucciones, microarquitectura, cachés y MMIO de RISC-V | [Ripes](https://github.com/mortbopet/Ripes) y [ripes.dk](https://ripes.dk/). El repositorio presenta el despliegue web como experimental. |
| Profundizar en memoria virtual, concurrencia y persistencia | [Operating Systems: Three Easy Pieces](https://pages.cs.wisc.edu/~remzi/OSTEP/), con capítulos gratuitos, ejercicios y proyectos. |
| Leer y modificar un sistema operativo docente | [xv6 para RISC-V del MIT](https://github.com/mit-pdos/xv6-riscv) y [el curso 6.1810](https://pdos.csail.mit.edu/6.1810/2025/). Requiere sus herramientas de arquitectura y emulación. |
| Conectar una simulación de almacenamiento con una base de datos real | [Arquitectura de SQLite](https://sqlite.org/arch.html) y [su documentación de WAL](https://sqlite.org/wal.html). |

La selección, las fuentes de gráficos/juegos y los límites de las consultas están registrados en [qa/research-systems.md](qa/research-systems.md), con fecha de consulta. Son opciones para distintos objetivos, no un ranking de popularidad.

## Campaña: aprender como una expedición

Cada lenguaje tiene cuatro mundos y 24 misiones: 12 ejercicios existentes elegidos como entrenamiento y 12 desafíos nuevos. Son **48 misiones de campaña en total**, que forman parte de los 804 ejercicios; no se suman como otros 48 ejercicios distintos.

| Nivel | Rust | Go |
| --- | --- | --- |
| Inicial | Robot, coordenadas, inventario y energía | Rover, comandos, mapas y estado parcial |
| Intermedio | Flags, checksum con rotación/XOR y frames binarios | Telemetría, endian, CRC32 y buffers independientes |
| Avanzado | Grafos, rutas y búsqueda BFS | Dependencias, ciclos y planificación de un DAG |
| Experto | Mini VM, saltos y presupuesto de instrucciones | Fallos, reintentos y cancelación cooperativa |

Cada mundo combina tres entrenamientos, una reparación tipo *lings*, una kata y un desafío final. Las guías conectan los temas y explican por qué importan. El editor, las pistas, los casos propios y el revisor son los mismos del laboratorio. Antes de programar podés manipular un robot en una grilla con batería y trazas de decisiones, o inspeccionar bits, longitud, endian y checksums de un paquete. Los modelos explican qué regla acepta o rechaza cada acción y distinguen los contratos de Rust y Go. Son simulaciones conceptuales: no ejecutan tu código ni otorgan XP.

- **20 XP** al aprobar todas las pruebas de una misión y **10 XP** por su predicción correcta. Se ganan una vez; editar o repetir no borra ni duplica esos logros.
- El desafío final se habilita después de verificar el código de las otras cinco misiones.
- Para superar el mundo necesitás las seis misiones verificadas, **150 de 180 XP**, la predicción final correcta y el checkpoint conceptual. Conseguís una insignia y se abre el siguiente mundo.
- Las pistas son gratuitas. Ver la solución queda identificado como práctica con apoyo y también permite avanzar. No hay vidas, castigos por tardar ni rachas obligatorias.
- Resolver ejercicios en el laboratorio libre también puede sumar sus logros a la campaña; los requisitos del mundo siguen vigentes.

Los sellos, insignias y checkpoints viajan con la copia de progreso. Son herramientas para organizar aprendizaje personal: el estado es local y editable, sin mecanismo de examen supervisado. Las respuestas de texto libre siguen siendo una oportunidad de reflexión, no una evaluación automática de comprensión.

## Qué se ejecuta y dónde

El editor es **CodeMirror 6**, incluido en el paquete. Ofrece resaltado de Rust y Go, sangría, cierre de delimitadores, búsqueda, historial y sugerencias sintácticas. No requiere CDN ni cuentas en otros servicios. No incluye rust-analyzer ni gopls; la revisión semántica llega al ejecutar.

Las pruebas se ejecutan a pedido con **Ejecutar y revisar** o **Ctrl/⌘ + Enter**. No se ejecutan por cada pulsación. La sección **Ver el programa completo y sus pruebas** muestra el programa actualizado; **Inventar una variante** copia un caso al editor de hipótesis, conservando un caso propio existente.

Al pulsar **Ejecutar y revisar**, el navegador manda el ejercicio, tu borrador y tu caso propio a `/api/runs`. El servidor arma el programa con su plantilla y lo compila y ejecuta en el sandbox del taller: contenedores aislados con gVisor, sin red, con Rust estable (edición 2024) y Go. El código no sale a ningún servicio externo.

El taller agrega una función de entrada y evalúa las expresiones booleanas de cada caso. Son comprobaciones reales de comportamiento; no lanza un proyecto completo con `cargo test` o `go test`.

Sin el servidor del taller no se compila. Mientras espera, la revisión muestra tu lugar en la fila y avisa si tarda más de lo normal; con otra ejecución en curso, espera su turno y vuelve a mandar sola; y si llegaste a un límite, dice cuándo volver a probar. «Cancelar ejecución» avisa al servidor: si seguía en la fila, no corre; si ya corría, termina en segundos y su resultado se descarta, así que la siguiente puede esperar ese turno. El taller distingue fallos de conexión, errores de compilación y casos fallidos, y nunca aprueba una prueba que el servidor no ejecutó.

Las lecturas, preguntas, modelos, notas, edición y generación de kits ZIP funcionan sin conexión una vez cargada la página. `dist/index.html` no es autónomo: pide la sesión y el contenido a la API, así que abierto como archivo local no carga. Servilo con Docker; `npm run preview` no pasa la API. Si el servidor no responde, quien ya estudió en ese navegador y no salió de su cuenta sigue con la última copia del contenido y un aviso con su fecha. Para desarrollar, `npm run dev` pasa `/api/` al stack levantado en el puerto de la variable de entorno `TALLER_PORT` (8080 por omisión). Ejecutar un kit descargado requiere el compilador local correspondiente; el contenedor web no lo proporciona.

El revisor combina diagnósticos del compilador, pruebas y explicaciones preparadas para cada consigna. No es un LLM conversacional ni califica automáticamente texto libre. Tres casos aprobados no demuestran corrección para todas las entradas, ausencia de carreras, soundness de unsafe o mejoras de rendimiento. Los modelos de memoria y canales son conceptuales; no son un depurador del programa escrito.

## Cobertura

| Nivel | Rust | Go |
| --- | --- | --- |
| Esenciales | Leer un ejercicio: la firma, un parámetro, la última expresión, un error de tipos y dos datos en orden. Valores y tipos: textos, `let`, `let mut`, decimales y la conversión con `as`. Decidir: `bool`, comparaciones, condiciones que se combinan, `if` con `else` y `match`. Repetir: `for` sobre un rango, `while`, contar y juntar un total. DIY · Listas: un valor por su lugar, recorrer, el más alto y buscar contando lo que cuesta. DIY · Pilas: `Vec` con `push` y `pop`, deshacer, cerrar en orden y cuánto cuesta crecer. DIY · Colas: correr la fila, mover un cartel, la ronda y una cola con dos pilas. DIY · Hashing: mirar un solo lugar, el resto como función hash, avanzar en ronda, mudar la tabla y medir el reparto. DIY · Árbol binario: subir hasta la raíz, recorrer una cadena de llamados, completar un torneo, visitar una cueva sala por sala y ordenar una guardia por urgencia. DIY · Árbol de búsqueda: descartar la mitad en cada paso, buscar en una lista ordenada, bajar por el árbol, agregar un número y medir cuántos pisos salen si llegan en orden. DIY · Balancear: qué número sube, medir las alturas, detectar un lado torcido, una rotación y las dos reglas de los árboles rojo-negro. DIY · Skip list: combinar un tren expreso y uno común, no pasarse de estación, repartir las líneas con una moneda, cambiar de línea y sumar todos los viajes. DIY · B-Tree y B+Tree: contar cajones, un índice del índice, elegir por cuál seguir, partir uno lleno y traer todas las fichas entre dos números. DIY · Tries: letras en común, el principio una sola vez, distinguir una palabra de su principio, autocompletar y juntar las letras que no dan a elegir. DIY · Merkle: la huella de unos datos, juntar huellas de a dos, notar dos pedazos cambiados de lugar, comprobar uno solo y encontrar cuál es distinto. DIY · Los árboles de las criptomonedas: una cadena de bloques, la transacción repetida, el camino de una cuenta, un millón de lugares vacíos y cuánto pesa una prueba. DIY · ¿Dónde vive un dato?: seguir una dirección, leer y cambiar lo que hay en ella, una copia que no cambia nada y por qué las listas se cuentan desde 0. DIY · Prestar, mover y compartir: mover una lista, prestarla en vez de darla, un valor que puede faltar, la primera ficha con struct y un recorrido de casa en casa. DIY · Una cadena de verdad: enganchar un eslabón con Box, buscar sin romper la cadena, take, darla vuelta y una función que se llama a sí misma. DIY · Un árbol con punteros: contar con recursión, insertar del lado que toca, un árbol que desaparece al mirarlo, sacar todo en orden y una rotación con nodos de verdad. DIY · Compartidos y peligrosos: varios dueños con Rc, cambiar algo compartido con RefCell, una memoria que nadie libera, direcciones sin red y desenganchar el vagón del medio. DIY · Compuertas: el primer tema del camino al kernel, de una sola pieza que se apaga con dos entradas prendidas a un circuito que suma números de ocho cifras. DIY · Una máquina que obedece: un bit que recuerda, los registros, una receta que se saltea un paso, una orden que es un número y una CPU que multiplica sin saber multiplicar. DIY · Hablar con el mundo: una letra en la memoria de la pantalla, el cursor, una pantalla que se borra al subir, un controlador de teclado y la marca que tiene todo kernel. DIY · Quién manda: órdenes reservadas para el ring 0, terrenos con dueño, una comparación al revés, los permisos en un solo número y en nombre de quién va un pedido. DIY · El timbre: a dónde va cada interrupción, dejar los registros como estaban, la orden que nunca se hizo, dormir hasta cierto tic y la triple falla que reinicia todo. DIY · Cada uno en su mundo: dos programas en la misma casa, los permisos de cada página, un marco que quedó sin limpiar, un cable por marco y prometer memoria que no hay. DIY · Pedir permiso: un pedido con número, no creerle la dirección a nadie, un número que cambia en el medio, por dónde iba un archivo y esperar sin molestar. DIY · Repartir turnos: una foto antes de cambiar de programa, la ronda de los que están listos, el que nunca avanzaba, dos que se esperan para siempre y el kernel en un tic. DIY · Bits: tachar cifras corriendo cables, un tablero de 32 luces, una luz que se prende al apagarla, sacar un dato con una plantilla y cambiar el verde de un color. DIY · Trucos con bits: contar votos en pocas vueltas, alinear una dirección, la media sin pareja, 64 lugares de un vistazo y la foto que más se parece. DIY · Traducir una dirección: la cuadra y la puerta de una dirección, una lectura que pisa dos páginas, todos en la primera casa, el tamaño de las cajas y doce cables de regalo. DIY · Un mapa de cuatro pisos: cuatro números en una dirección, recorrer las tablas, los cables en el orden equivocado, crear sólo las tablas que hacen falta y el atajo de las páginas grandes. DIY · Recordar lo buscado: el papelito de la MMU, un gancho para cada página, los recuerdos de otro programa, un turno para cada lugar y avisarles a todos los núcleos. DIY · Permisos y fallas: escribir o ejecutar, la nota que deja una falla, el permiso que falta en un piso, las pisadas de cada página y el juez de las fallas. DIY · Memoria virtual: lo que se pide y lo que se gasta, el escalón que cruje debajo de la pila, la ventana a un archivo, la baulera en el disco y más memoria de la que hay. DIY · ¿A quién sacar?: la que hace más que no se usa, la que sale más barata, el cliente de siempre, más lugar y más viajes, y cuántos programas entran sin ahogarse. DIY · Repartir la memoria: el primer hueco donde entra, medidas que se duplican, terrenos linderos, la otra mitad y un repartidor completo. DIY · Una computadora adentro de otra: un mapa adentro de otro, quién atiende cada falla, cuánto cuesta traducir dos veces, las órdenes que se simulan y un turno adentro de otro. DIY · La MMU completa: sí o el motivo, el mundo de un programa, la casa que todavía tenía gente, la última copia y la MMU entera. Jugar con textos: el cartel de cada mesa, tapar una contraseña, letras que ocupan más de un byte, cortar y limpiar una lista, y frases que se leen al revés. Del texto al número, y al revés: leer una edad, alinear un ticket, ceros adelante, sumar una servilleta y un punto cada tres cifras. Listas con ayuda: preguntarle a una lista, ordenar y cortar, repetidos que no se iban, mirar de a dos y repartir en cajas. Buscar por nombre: el precio de un plato, contar votos, sumar entregas, el primero que se repite y el índice de un libro. Tus propios tipos: la ficha de un perro, el termo que sabe cuánto le falta, prestar para cambiar, un ascensor que cuida sus reglas y pasar agua de un bidón a otro. Una cosa, o la otra: piedra, papel o tijera, mirar dos cosas a la vez, el caso que nadie decidió, opciones con sus datos y el camino de un pedido. Cuando algo sale mal: un no que explica, pasar el error, un programa que se rendía, errores con nombre y el renglón roto. Funciones que se pasan: reglas de un renglón, el mismo cambio para todos, llevarse lo que se usa, ordenar a gusto e insistir. La cinta transportadora: etiquetar cajas, sumar lo que entró, un cuaderno en blanco, la página de un catálogo y la racha más larga. Un contrato para muchos: qué ruido hace cada cosa, un precio que sabe mostrarse, versiones mal ordenadas, un menú de lo que sea y un viaje en tramos. Leer, escribir y medir el tiempo: un recibo que va a cualquier lado, el cuaderno del sereno, el Enter que no se ve, un cronómetro y adivinar un número. Varias cosas a la vez: dos cajeros, una persona por urna, el cuaderno que se llevó otro, un canal y la última entrada. Un programa entero: una lista del súper que entiende órdenes, cuida sus reglas, se muestra y conversa | Leer un ejercicio: la firma, un parámetro, `return`, un error de variable sin usar y dos datos en orden. Valores y tipos: `string` y `len`, variables que cambian, decimales y las conversiones `int` y `float64`. Decidir: `bool`, comparaciones, condiciones que se combinan, `if` con `else` y `switch` con `default`. Repetir: `for` con `range`, de tres partes y con una condición, contar y juntar un total. DIY · Listas: un valor por su lugar, recorrer con `range`, el más bajo y buscar contando lo que cuesta. DIY · Pilas: `append` y `[:n]`, volver atrás, sacar en orden y cuánto cuesta crecer. DIY · Colas: correr la cinta, avanzar un número, `[n:]`, la ronda y una cola con dos pilas. DIY · Hashing: mirar un solo lugar, el resto como función hash, avanzar en ronda, ampliar la tabla y medir el reparto. DIY · Árbol binario: subir hasta la raíz, recorrer una cadena de volantes, juntar las ventas por zona, abrir carpetas adentro de carpetas y ordenar ofertas por precio. DIY · Árbol de búsqueda: descartar la mitad en cada paso, buscar en una lista ordenada, bajar por el árbol, anotar un nombre y contar las preguntas si llegan en orden. DIY · Balancear: qué nombre sube, medir las alturas, detectar un lado desparejo, una rotación y las dos reglas de los árboles rojo-negro. DIY · Skip list: combinar un ascensor y la escalera, elegir la pestaña de una agenda, repartir los caminos con una moneda, cambiar de ascensor y encontrar el peor viaje. DIY · B-Tree y B+Tree: contar páginas, cuántas lecturas hacen falta, elegir por cuál seguir, partir una llena y traer todos los precios entre dos números. DIY · Tries: letras en común, compartir el principio, distinguir una palabra de su principio, autocompletar y juntar las letras que no dan a elegir. DIY · Merkle: la huella de un libro, juntar huellas de a dos, notar dos páginas cambiadas de lugar, comprobar una sola y encontrar cuál es distinta. DIY · Los árboles de las criptomonedas: un cuaderno que se cuida solo, el renglón repetido, el camino hasta una cuenta, un hotel casi vacío y cuánto pesa una prueba. DIY · ¿Dónde vive un dato?: seguir una dirección, leer y cambiar lo que hay en ella, una copia que no cambia nada y por qué las listas se cuentan desde 0. DIY · Prestar, mover y compartir: dos listas con los mismos números, un append que pisa, una dirección que puede ser nil, la primera ficha con struct y un tren vagón por vagón. DIY · Una cadena de verdad: enganchar canciones adelante y al final, quitar una sin perder el resto, invertir la lista y la tortuga y la liebre. DIY · Un árbol con punteros: la primera función que se llama a sí misma, buscar una ficha, un inspector distraído, el podio y borrar al que tiene dos. DIY · Compartidos y peligrosos: un tren enganchado de los dos lados, sacar uno del medio, un fantasma en la fila, la última ventana que usaste y direcciones sin red. DIY · Compuertas: el primer tema del camino al kernel, elegir con canillas entre dos cámaras, un aviso que olvida, restar con el circuito que suma y una ALU chiquita. DIY · Una máquina que obedece: un cartel que se sostiene solo, llegar a un casillero por sus cables, volver de una nota al pie, un ensamblador y un programa que cambia sus propias órdenes. DIY · Hablar con el mundo: letras con dos colores, mostrar un número sin fmt, un disco que no arranca, borrar mientras escribís y una consola que sube sola. DIY · Quién manda: un jueguito al que frenan, terrenos que no se pisan, un pedido que se pasa, leer la tabla del kernel y una puerta para subir de nivel. DIY · El timbre: preguntar cada tanto o esperar un timbre, atender entre dos órdenes, un kernel que quedó sordo, de quién fue la culpa y el mostrador que atiende a todos. DIY · Cada uno en su mundo: la misma dirección en dos mapas, un mapa de mapas, una dirección que quedó vieja, copiar recién al escribir y a qué página sacar. DIY · Pedir permiso: el menú del kernel, juntar letras para viajar menos, un mensaje que llega por la mitad, quién puede abrir un archivo y un pedido de punta a punta. DIY · Repartir turnos: listo no es corriendo, dos sumas que se pisan, cambiar de programa sin perder nada, una llave y su fila, y muchos programas en una pantalla. DIY · Bits: contar hasta 31 con una mano, un álbum en un número, una figurita que se lleva a otras, una fecha en 16 cables y cambiarle el mes. DIY · Trucos con bits: un candado que se abre con lo que se cierra, el cable que delata un error, un número leído al revés, todas las pizzas posibles y los amigos en común. DIY · Traducir una dirección: la fila y la butaca, cuántas veces se cambia de página, las cartas a la misma cuadra, cuánto pesa un mapa y un mapa que vive en la memoria. DIY · Un mapa de cuatro pisos: qué renglón mirar en cada piso, cuántas tablas hacen falta, una tabla que se soltó antes de tiempo, contar las lecturas y compartir el mapa del kernel. DIY · Recordar lo buscado: acordarse de una sola página, sacar a la más vieja, lo que no conviene anotar, la que hace más que no se usa y una etiqueta por programa. DIY · Permisos y fallas: qué puede hacer cada parte de un programa, el seguro del kernel, la alarma que sonaba para uno solo, guardar sólo lo que cambió y la aduana de la MMU. DIY · Memoria virtual: lo que comparten los programas, pedir de a páginas, la dirección de nadie, el original o una fotocopia y leer por adelantado. DIY · ¿A quién sacar?: la que menos se usó, si supieras el futuro, la que no se puede sacar, lo de ayer vale la mitad y socios e invitados. DIY · Repartir la memoria: reusar lo que volvió, lugar libre que no sirve, soltar dos veces lo mismo, juntar los huecos y una caja para cada tamaño. DIY · Una computadora adentro de otra: correr cada memoria a su lugar, un mapa con las dos cuentas hechas, página o marco, el globo que devuelve memoria y mudar una máquina prendida. DIY · La MMU completa: tablas que se crean solas, páginas grandes, la marca que no quedó, sacar una página sin romper nada y dos programas en la misma memoria. Jugar con textos: el grito de gol, buscar sin mirar mayúsculas, la inicial entera, armar un hashtag y correr las letras de un mensaje. Del texto al número, y al revés: leer un número de rifa, armar un marcador, el turno que salía como letra, agrandar una receta y leer y mostrar un tiempo. Listas con ayuda: el puesto en la fila, la nota más alta y la más baja, ordenar sin tocar la original, buscar por la mitad y unir dos listas. Buscar por nombre: ¿está o no está?, las figuritas que sobran, un mapa que no existía, quién quedó adentro y un informe siempre ordenado. Tus propios tipos: la ficha de un libro, hasta dónde llega el auto, el aumento que nadie cobró, un montacargas y el envido. Una cosa, o la otra: los cuatro palos, una escalera de preguntas, el valor vacío que aprobaba créditos, formas de pago y un molinete. Cuando algo sale mal: entregar un error, sumarle contexto, reconocer uno envuelto, juntar varios y un error propio. Funciones que se pasan: reglas de un renglón, una cantidad cualquiera de datos, dos cajas con la misma cuenta, ordenar a gusto y cerrar siempre. La cinta transportadora: la primera palabra larga, una cuenta regresiva, el mozo que no paraba, un colador y una canilla sin fin. Un contrato para muchos: el peso de la mochila, un tamaño que sabe mostrarse, un horario que nadie entendía, montones de lo que sea y un control universal. Leer, escribir y medir el tiempo: la pizarra del bar, quién habla más, un temporizador sin unidad, los días que faltan y guardar una partida. Varias cosas a la vez: dos trabajos a la vez, preguntar en todos los negocios, una cuenta apurada, esperar con límite y un asiento para ocho. Un programa entero: la agenda de una peluquería que entiende órdenes, cuida sus turnos, se muestra y conversa |
| Inicial | Expresiones, tipos, control, funciones, ownership, préstamos, texto y slices | Tipos, conversiones, funciones, control, arrays, slices, maps, texto y Unicode |
| Intermedio | Structs, enums, patrones, Option/Result, colecciones, iteradores y traits | Structs, punteros, errores, interfaces, method sets, defer, panic y recursos |
| Avanzado | Genéricos, lifetimes, threads/canales/Arc/Mutex, KV, Box/Rc/RefCell/Weak, dispatch y tipos asociados | Goroutines/canales, KV, genéricos/restricciones, punteros, métodos y composición |
| Experto | Módulos/macros, conversiones, testing, Future/Pin/Send/Sync, Drop, raw pointers, Cow y decisiones de costo | Context/select/cancelación, sincronización, I/O, JSON, HTTP, pruebas, paquetes y medición |

La ampliación 76–100 agrega reglas numéricas (FizzBuzz, Euclides, primos y bits), texto y Unicode, RLE, pilas, delimitadores, búsqueda e intervalos. Rust continúa con parsers, frames, un buffer acotado, caché LRU/TTL, journal, versionado y rollback lógico. Go suma ventanas, matrices, tokenización, RPN, LRU/TTL, replay idempotente y lecturas parciales/cancelables con `io.Reader`. Cada consigna delimita qué comportamiento comprueba.

Las 12 misiones de proyecto amplían Cargo, módulos, dependencias, CLI, archivos, async runtimes, testing/fuzzing, perfiles, FFI/unsafe y persistencia/transacciones. Incluyen criterios de comprobación y documentación oficial. Son trabajo externo con revisión manual: el sandbox del navegador no reemplaza esas herramientas ni todos los escenarios de producción.

## Un kernel de verdad

Los ocho temas que van de «Compuertas» a «Repartir turnos» simulan una computadora con funciones. Para quien los hizo en Rust, el laboratorio ofrece al final un **kit ZIP**: un kernel de 64 bits que arranca en QEMU, en la computadora de cada uno. Está casi todo escrito, y faltan seis funciones. El propio kernel las prueba al arrancar, y muestra en la pantalla qué falta o qué no dio.

Necesita Rust y QEMU instalados; la guía del kit explica cómo. Es un paso manual: el taller no lo corre, no lo revisa y no lo cuenta como ejercicio. Su fuente es `content/kernel-kit/`, y `npm run build` lo deja en `dist/kits/tu-kernel.zip`. Para compilarlo y arrancarlo de verdad en cada etapa, con `cargo` y `qemu-system-x86_64` instalados:

```sh
npm run test:kernel-kit
```

## Cuentas

Las cuentas son por invitación: el registro abierto existe, pero viene apagado y necesita correo. Con el stack levantado, desde esta carpeta:

- **Alta:** `docker compose exec php php artisan taller:invite ana@example.com` imprime el link de aceptación; para el primer administrador, agregá `--role=admin`. Repetirlo renueva la invitación.
- **Recuperación:** `docker compose exec php php artisan taller:password-reset-link ana@example.com` imprime el link para elegir una contraseña nueva.
- **Ingreso:** el taller pide la sesión al abrir. El link de alta crea la cuenta y muestra el aviso de privacidad; «Tu cuenta», en la barra superior, muestra si tu progreso está al día y permite cambiar la contraseña, descargar los datos, borrar la cuenta y salir.
- **Aviso de privacidad:** el texto es provisional: antes de abrir el taller al público hay que completar quién responde por los datos y subir la versión. La que acepta cada cuenta es `PRIVACY_VERSION` en `.env` (opcional; por omisión, `2026-12-dev-3`) y tiene que coincidir con la de `frontend/src/entities/privacy-notice/config/privacy-notice.ts`; si no coinciden, ninguna alta se completa y tampoco entra quien ya tiene cuenta, porque el taller no puede registrar que aceptó el aviso.
- **Despliegue sobre un taller en uso:** antes de publicar la versión que exige la sesión, invitá a cada alumno con `taller:invite` y entregale su link. Quien olvidó la contraseña recibe uno nuevo con `taller:password-reset-link`.
- **Administración:** quien es admin abre «Tu cuenta» y «Administrar el taller»: busca y filtra cuentas, las deshabilita, rehabilita o borra, da y quita el rol de admin, e invita a varias personas con un enlace para cada una. El enlace se muestra una sola vez. Las acciones delicadas piden la contraseña. Si el taller manda correos, también invita y reenvía por correo, ve si cada correo salió y le manda a un alumno un enlace para elegir contraseña. En «Uso del taller» ve cuánto se usa, cómo le va a cada ejercicio, qué alumnos no vienen y si el sandbox alcanza. Desde ahí o desde la lista de cuentas abre el uso de una: qué resolvió, sus intentos, su actividad y sus ejecuciones. El taller anota qué admin miró cada cuenta, y nunca muestra qué opción eligió en una pregunta ni sus notas. La recuperación de un admin, o de cualquiera si no hay correo, es por consola, con `taller:password-reset-link`.
- **Exportar y suprimir:** están en «Tu cuenta» («Descargar mis datos» y «Borrar mi cuenta»). `POST /api/me/export` descarga un JSON con todo lo que la cuenta guardó (hasta tres veces por día). `DELETE /api/me` (la propia) o `DELETE /api/admin/users/{id}` (un admin) borra la cuenta entera en segundo plano: el progreso, los intentos, el código y las importaciones. Las dos piden la contraseña reconfirmada.
- **Respaldos:** cada supresión deja una fila en el libro `account_deletions` durante 35 días. Guardá una copia del libro junto a cada respaldo de la base. Al restaurar, después del volcado y del binlog y antes de abrir el tráfico, `docker compose run --rm --no-deps -T migrate php artisan taller:reapply-deletions - < libro.tsv` vuelve a borrar las cuentas suprimidas desde ese respaldo (con la cuenta de `migrate`: sube el contador de ids, y la de la aplicación no puede). El formato del libro está en `specs/010-c3b-admin-ciclo-de-vida/contracts/console.md`.
- **Volumen existente:** los usuarios y privilegios de MySQL de `docker/mysql/db-grants.sql` los aplica el servicio `grants` en cada arranque; `docker compose --profile ops run --rm db-grants` los vuelve a aplicar sin reiniciar nada, y `deploy.sh` lo corre solo. Sin ellos, el chequeo de transacciones abiertas de las migraciones falla y el correo no sale.

Los contratos están en `specs/004-c3-identidad-acceso/contracts/` y, para la administración y el ciclo de vida, en `specs/010-c3b-admin-ciclo-de-vida/contracts/`.

## Correo

Sin configurar nada, el taller queda en **modo sólo link**: no manda correos, los links salen por consola y lo que pediría un correo responde 503 `mail_unavailable`. El correo lo manda un único servicio, `worker-mail`, por SMTP.

Para prenderlo, escribí en `.env` las credenciales de tu proveedor y desplegá otra vez:

- `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME` y `MAIL_PASSWORD`, las del relay SMTP;
- `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` y `MAIL_EHLO_DOMAIN`, el remitente de tu dominio;
- `MAIL_MAILER=smtp`.

Poné `MAIL_MAILER=smtp` sólo cuando `APP_URL` sea público: con `localhost`, los links de los correos no abren fuera de tu equipo y `worker-mail` lo advierte al arrancar. El registro abierto se prende aparte, con `REGISTRATION_OPEN=true`; limitalo con `REGISTRATION_ALLOWED_DOMAINS` (dominios separados por comas), porque vacío acepta cualquiera.

Para probarlo sin proveedor, el perfil `dev` suma Mailpit, un buzón local que se ve en http://127.0.0.1:8025:

```sh
MAIL_MAILER=smtp MAIL_HOST=mailpit MAIL_PORT=1025 MAIL_REQUIRE_TLS=false docker compose --profile dev up --build -d --wait
sh backend/api/scripts/check-mail.sh
```

`MYSQL_ROOT_PASSWORD` sólo puede tener letras, números, `.`, `_`, `~` y `-`: con otros símbolos, el servicio `grants` falla y `worker-mail` no arranca. `init-env.sh` la genera así; si tu `.env` tiene una escrita a mano con símbolos, cambiá la contraseña de `root` en MySQL y después en `.env`.

El email de una cuenta se cambia sólo por consola: `docker compose exec php php artisan taller:change-email <actual> <nuevo>`.

## Guardado y cambio de PC

El avance se guarda en tu cuenta: entrás desde otro dispositivo y seguís donde estabas. Incluye borradores, casos propios, resultados, predicciones, notas, repasos, recursos favoritos, recorrido, campaña y sellos, etapas y notas de Sistemas. La escena momentánea de un simulador puede reiniciarse al volver; las observaciones ya obtenidas se conservan.

- **Sin conexión:** cada cuenta tiene además su espacio en el navegador (`taller-v2:<id>:…` en `localStorage`), con una copia de lo último que supo del servidor y la cola de lo que falta enviar. Se puede seguir estudiando sin red, también después de recargar si no saliste de tu cuenta; al volver la conexión, los cambios salen solos.
- **Dos dispositivos o dos pestañas:** se combinan campo por campo y gana la última escritura; lo ya aprobado no se pierde. El lenguaje, los minutos de foco y el ejercicio elegido de otro dispositivo se aplican al abrir el taller, no a mitad de una sesión.
- **«Salir»** manda lo pendiente y borra de ese navegador lo que guardó la cuenta. Si algo no se pudo enviar, pregunta: conservarlo en ese navegador hasta que vuelvas a entrar, descartarlo o volver al taller. En una computadora compartida no se puede conservar, y ofrece descargar una copia, que no se puede volver a importar. Los espacios de otras cuentas se borran al entrar si no tenían nada pendiente, o a los 30 días.
- **«Estoy en una computadora compartida»,** en «Tu cuenta», borra en el momento lo que esa cuenta guardó en el navegador y sigue en la memoria de la pestaña: lo que no llegue al servidor se pierde al cerrarla, y el navegador pregunta antes.
- **El avance de antes de tener cuenta** (las claves `taller-*-v1`) no se toca. Al entrar, el taller pregunta «¿Este progreso es tuyo?» y sólo con un sí lo suma a la cuenta; el original queda archivado en ese navegador hasta que salgas.

**Exportar mi progreso** descarga una copia en JSON, e **Importar una copia**, en **Método y notas**, la suma a la cuenta: nunca pisa un valor más nuevo y pide confirmación si la copia parece de otra persona o llega después de un «Borrar todo». Se aceptan copias anteriores sin campaña o Sistemas. El servidor guarda el crudo de cada importación 90 días y después lo borra (`progress:prune-import-payloads`, cada hora).

Si el progreso guardado en el navegador no se puede leer, o trae datos que esta versión no reconoce, el taller conserva el texto original en una ranura de respaldo (`…:respaldo` y hasta cuatro más, `…:respaldo-2` a `…:respaldo-5`, que nunca se pisan) y te avisa al abrir; al cargar o al cambiar de vista nunca reescribe tu progreso. Si no hay lugar para el respaldo, esa sección deja de guardar en el navegador durante la sesión y el aviso te lo dice. En **Método y notas** podés descargar cada respaldo.

«Borrar todo» pide tu contraseña y borra el avance en el servidor y en el espacio de la cuenta, con los respaldos; si el servidor no lo confirma, no toca nada del navegador. Los demás dispositivos lo ven la próxima vez que se comunican, y lo que tenían sin enviar queda aparte en una copia. El historial de tus ejecuciones queda hasta que borres la cuenta.

La API es `POST /api/sync`, `GET /api/progress`, `POST /api/progress/import` y `POST /api/progress/reset`. El servidor recuerda cada operación aplicada 14 días para reconocer un reenvío, y el `scheduler` poda las más viejas cada hora (`progress:prune-sync-operations`). El ZIP de un proyecto y el JSON de progreso cumplen funciones diferentes: descargá ambos si querés conservar código y recorrido.

## Desarrollo

El sitio es una aplicación de React con TypeScript/TSX, construida con Vite, con una sola raíz y un router propio. El código se escribe en TypeScript con módulos ES (`export`/`import`). Rust y Go siguen siendo los lenguajes de los ejercicios. Node ejecuta las herramientas de construcción y QA, no un servidor de aplicación ni los compiladores.

```sh
npm ci
npm run build
```

Prettier formatea todo el código propio (`npm run format`). Para que `git blame` omita los commits que sólo cambiaron formato, ejecutá una vez `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

Vite, como build único, empaqueta estilos, editor y aplicación en `dist/`, desde `frontend/src/index.html` y `frontend/src/app/main.tsx`: el HTML, una hoja y tres módulos. El primero es el del arranque; el de la administración sólo lo baja un admin, y el de las escenas que se pueden jugar, quien abre el laboratorio. El currículo no va en el build: el arranque lo pide a la API, con la sesión, antes de evaluar las vistas. Los checks validan 157 ejercicios por lenguaje (20 de Esenciales, 100 del recorrido, 12 nuevos de campaña y 25 de Sistemas), más 16 temas del Atlas por lenguaje. Docker reconstruye desde las fuentes y el lockfile.

Archivos principales: `content/` (el currículo en YAML: ejercicios del recorrido, 24 desafíos nuevos y núcleos de Sistemas con su código Rust y Go real, mundos, talleres, Atlas y guía), `tools/content/` (valida `content/` y genera `build/curriculum.json`), `frontend/src/pages/atlas/` (Atlas React: componentes y modelo), `frontend/src/app/` (la entrada, el arranque en `boot/`, la raíz en `root/`, el marco de la página en `shell/`, el router en `router/` y el armado de cada página en `routes/`), `frontend/src/shared/` (helpers comunes, el cliente de la API en `api/http`, editor CodeMirror en `ui/code-editor`), `frontend/src/entities/exercise/` (evidencia y ejecución), `frontend/src/features/download-project-kit/` (kits ZIP), `frontend/src/entities/guide/` (tipos y progreso de la guía), `frontend/src/entities/campaign/` (reglas de la campaña), `frontend/src/pages/lab/` (el laboratorio en React: mapa, editor, ejecución, revisión y exploradores) y `frontend/src/pages/campaign/` (la página de la campaña en React, con su hoja `campaign-page.css`).

Sistemas separa los datos y modelos puros: `frontend/src/entities/systems-simulation/` define el contrato común (`defineModel`) y contiene los 25 modelos de los cuatro dominios; las fichas de los talleres están en `content/workshops/` y los núcleos Rust/Go, en la sección `systems` de `content/<lenguaje>/manifest.yaml`, con una carpeta por núcleo en `content/<lenguaje>/exercises/`. `frontend/src/entities/systems-workshop/` conserva los sellos e importa progreso, y `frontend/src/entities/campaign/` aplica las reglas de la campaña; `frontend/src/pages/systems/` (React: `ui`, con su hoja `systems.css`, y `model`) muestra el catálogo, los controles y las escenas SVG, con la selección en la URL. `frontend/src/features/download-project-kit/` genera proyectos y archivos ZIP con `fflate`; Vite lo incluye en la aplicación sin CDN y su check lo empaqueta en memoria con esbuild.

### Contenido del currículo

El currículo se edita en `content/`; `build/curriculum.json` es una salida generada que no se versiona.

El generador también escribe `build/curriculum.meta.json`, que acompaña al documento: la huella de cada una de las 20 porciones que sirve la API (las 19 del contenido y la plantilla del harness, en `GET /api/harness`) y de cada ejercicio, las claves de las etapas de taller y el commit de origen. Es lo único que `content:import` y la API toman como verdad de esas huellas; no se edita ni se versiona.

Cada etapa de `content/workshops/<id>.yaml` lleva una clave estable `id: e<N>` y, si ya existía en la versión 1, su `v1Index`. Las claves no se renumeran ni se reutilizan, y se publican como el `id` de cada etapa (el `v1Index` no se publica): el progreso del servidor apunta a ellas. `qa/fixtures/workshop-steps-v1.json` es el contrato de las 100 etapas actuales. Una etapa nueva lleva la clave siguiente y no lleva `v1Index`.

```
content/<rust|go>/manifest.yaml      etapas en orden (recorrido, desafíos, núcleos y Esenciales) y sus valores por defecto
content/<rust|go>/exercises/<id>/    exercise.yaml, starter.<rs|go> y solution.<rs|go>
content/campaign/  content/workshops/  content/atlas/
                                     manifest.yaml con el orden y un <id>.yaml por registro
content/guide/                       biblioteca, fuentes y un manifiesto con sus pasos por recorrido
content/harness/                     rust.tpl y go.tpl, la plantilla del programa que arma cada ejecución
```

Para agregar un ejercicio:

1. Elegí un ID que nunca se haya usado: los IDs indexan el progreso guardado. El generador toma el orden y la etapa del manifiesto, pero `qa/content-check.ts` ata cada ID a su posición (`rust-01`, `rust-02`…), calcula la etapa a partir de ella y espera 100 ejercicios de recorrido, 12 desafíos y 25 núcleos por lenguaje, y los de Esenciales de a cinco, desde el 138; y `qa/systems-check.ts` fija el total (884 ejercicios, 442 por lenguaje, con los núcleos en los IDs 113 a 137): un ejercicio nuevo cambia esos asserts en el mismo commit.
2. Agregalo a la lista `exercises` de su etapa en `content/<lenguaje>/manifest.yaml`. Una etapa nueva va al final de su sección; fuera de `essentials`, es un cambio con su propio ADR, porque corre la etapa de las que siguen ([ADR 0010](docs/adr/0010-esenciales-ids-y-etapas.md)). En `essentials`, un tema con `-essentials-diy-` en su `topicId` aparece en la pestaña DIY, y uno con `-essentials-diy-challenges-` es de desafíos: se muestra sin código, con las reglas y las restricciones, y con sus casos cerrados ([spec 037](specs/037-e7-desafios/spec.md)).
3. Creá `content/<lenguaje>/exercises/<id>/` con tres archivos:
   - `exercise.yaml`, sólo con lo que difiere de `defaults` y de la etapa: título, textos, instrucciones, tres pruebas con su clave `id`, tres pistas, revisión, transferencia y predicción; si hace falta, también `level`, `kind`, `minutes`, `imports`, `visual` o `sources`. El generador además exige que un núcleo de infra lleve `workshopId` y `challengeType`; que un desafío no declare `challengeType`, porque lo fija su posición en el mundo (reparación, kata o jefe); y que cada mundo de desafíos tenga exactamente tres ejercicios. En la sección `essentials`, el nivel lo fija la sección: ni la etapa ni el ejercicio lo declaran;
   - `starter.<rs|go>` y `solution.<rs|go>`, con el código tal cual. Los `.go` empiezan con `package main` y una línea en blanco.
   Un desafío no lleva tres pruebas sino entre 10 y 100, y no se escriben a mano: salen de su oráculo, en `qa/challenges/`, con `node qa/challenge-oracle-check.ts --write`. Su `why` tiene el enunciado en la primera línea y una regla en cada una de las siguientes, e `instructions` son las restricciones.
4. Corré `npm run curriculum`, que valida todo `content/` y nombra el archivo y el campo de cada error. Después, `npm test`.
5. Para verlo en el taller, `docker compose up --build -d --wait`: el servicio `migrate` importa el contenido nuevo a MySQL, de donde lo lee la API. `npm run dev` y la vista previa muestran el contenido del stack, no el de `content/`.

Si cambiás la **forma** de una porción (un campo que se agrega, se saca o cambia de tipo), subí `COPY_FORMAT` en `frontend/src/shared/api/content/content-copy.ts`: así los navegadores descartan la copia guardada con la forma anterior.

La clave de una prueba tiene de 1 a 64 letras ASCII, dígitos o guiones bajos, es única dentro del ejercicio y no puede ser `custom`, que es la prueba propia del alumno. Las claves no cambian ni se reutilizan, porque las marcas de evidencia y los veredictos guardados las nombran: una prueba quitada no vuelve con la misma clave (`content:import` lo rechaza), y una prueba nueva lleva otra.

En los YAML, un `#` después de un espacio empieza un comentario: un texto con `#` (como `#[test]` o `#2`) va entre comillas, y los comentarios van en su propia línea, sin más sangría que la clave: con más sangría, YAML la pega al valor sin comillas de arriba. `npm run curriculum` rechaza los dos casos.

`qa/fixtures/content-baseline-e1.json` congela las etapas y las huellas de los 274 ejercicios anteriores a Esenciales: no se regenera. Un ejercicio nuevo cambia a propósito contratos que se actualizan a mano: `qa/fixtures/curriculum-ids.json`, los asserts de `content-check` (cantidades, ID por posición y etapa) y de `systems-check` (totales), y las cantidades de este README. `npm run format` también formatea los YAML.

## Verificación

```sh
npm run build
npm test
```

`make check` corre lo mismo que el job del front de la CI (sin los E2E), y además `git diff --check`; `make e2e` construye y corre Playwright. `make secrets` busca secretos con gitleaks en toda la historia de Git, como el job `secrets` de la CI sobre los commits de cada PR (`tools/quality/AGENTS.md`).

`npm test` ejecuta, en el orden de `qa/run-checks.ts`, todos los checks locales en TypeScript; cada uno corre también por separado con `node qa/<check>.ts`. Comprueban el build sin el currículo ni código en línea, el contrato de IDs del currículo, el contenido, las reglas de campaña, contexto de campaña y Sistemas dentro del laboratorio y los modelos de robot/paquetes. `systems-check` cubre el catálogo y el motor de sellos; los cuatro checks de dominio prueban reglas de sus simulaciones. El check de kits crea ZIP, los vuelve a leer con un decodificador independiente y compara archivos, CRC y contenido del borrador. Estos comandos son comprobaciones locales; por sí solos no demuestran que un programa haya compilado.

Para ejecutar además `cargo test` y `go test` sobre los kits en contenedores descartables:

```sh
node qa/project-kit-check.ts --docker
```

Esta comprobación opcional requiere Docker y las imágenes `rust:1.90-alpine` y `golang:1.25-alpine` disponibles localmente; el script no las descarga. Está separada de la construcción del contenedor web y no usa el sandbox del taller. Para actualizar deliberadamente el registro de evidencia después de esa ejecución completa, agregá `--write-report`. No lo uses en una comprobación solamente estructural: reemplazaría evidencia previa de compiladores.

Las pruebas del navegador también deben comprobar editor, guardado, importación/exportación, respuesta del revisor, accesibilidad de teclado y diseño móvil.

La auditoría del currículo corre la solución y el código inicial de cada ejercicio en el sandbox propio, con runsc y una instancia del ejecutor sólo para ella, y no escribe nada en la base. Es la única verificación del currículo con compiladores reales.

```sh
npm run api:audit   # con el stack levantado: soluciones que aprueban e iniciales que fallan, con su informe
npm run audit:gate -- --body-file=qa/curriculum-audit/summary.md   # el check del resumen, como en la CI
```

La API Laravel tiene pruebas propias, fuera de `npm test` porque necesitan Docker:

```sh
npm run api:test          # Pest contra una MySQL de prueba descartable (tmpfs)
npm run api:test:down     # apaga esa base de prueba y borra su red
npm run api:format:check  # formato PHP con Pint
npm run api:analyse       # análisis estático de PHP con PHPStan (Larastan, nivel 9)
npm run api:smoke         # con el stack levantado: Nginx, PHP-FPM y Laravel
npm run api:content:check # con el stack levantado: las 20 porciones a través de Nginx
npm run api:runs:check    # con el stack levantado: ejecuciones reales en el sandbox, cuotas y cola
npm run api:sync:check    # con el stack levantado: dos clientes que convergen, reintentos, poda y las cifras de SC-010
npm run api:import:check  # con el stack levantado: las copias v1, «Borrar todo», el tope de 24 MiB y la medición de la importación
```

## Fuentes y atribución

La ampliación se apoya en los formatos de [Rustlings](https://rustlings.rust-lang.org/usage/), [100 Exercises](https://rust-exercises.com/100-exercises/), [Exercism](https://exercism.org/), [Learn Go with Tests](https://quii.gitbook.io/learn-go-with-tests) y [Gophercises](https://gophercises.com/). La investigación con conversaciones de Reddit, foro de Exercism, fechas y límites de la evidencia está en [qa/research-additions.md](qa/research-additions.md). Son referencias de diseño; nuestros desafíos de Rust no son una copia del curso 100 Exercises. La campaña también referencia [Golings](https://github.com/madhank93/golings), un proyecto comunitario. No empaqueta ni ejecuta las CLI de Rustlings o Golings: reutiliza nuestro runner y ofrece desafíos originales con una dinámica de reparación, pistas y comprobación.

Los ejercicios enlazan documentación de lenguajes o fuentes del algoritmo y sistema que estudian. La biblioteca mantiene todos los recursos de la guía; el mapa de laboratorios agrega enlaces de práctica por lenguaje y una explicación de las referencias comunitarias. Los ejercicios, explicaciones y modelos fueron redactados para este taller. Sus fuentes primarias y decisiones de alcance están en [qa/research-systems.md](qa/research-systems.md).

El diseño educativo toma como referencia [freeCodeCamp](https://contribute.freecodecamp.org/how-to-work-on-coding-challenges/), [los casos propios de LeetCode](https://support.leetcode.com/hc/en-us/articles/32442719377939-How-to-create-test-cases-on-LeetCode), [las pistas de Codecademy](https://help.codecademy.com/hc/en-us/articles/23400751016859-AI-Features-available-on-Codecademy), [Educative](https://www.educative.io/courses/rust-programming-language) y [Replit Learn](https://learn.replit.com/docs/ai-foundations/lesson-4). No hay afiliación con estas plataformas.

[CodeMirror](https://github.com/codemirror/dev) y sus dependencias conservan sus avisos de licencia en `frontend/EDITOR-LICENSES.txt` y en el bundle incluido. [Monaco](https://github.com/microsoft/monaco-editor), derivado de VS Code, fue otra alternativa evaluada; se eligió CodeMirror por su integración modular en una página autónoma. El contenedor utiliza [NGINX Unprivileged](https://github.com/nginx/docker-nginx-unprivileged).

Se reutiliza [canvas-confetti](https://github.com/catdad/canvas-confetti) para las celebraciones, con la preferencia de movimiento reducido y limpieza al salir de la vista. Su API se verificó con Context7 y su licencia se conserva en `THIRD-PARTY-NOTICES.txt`. La interfaz y los compiladores permanecen separados: no hace falta traducir los ejercicios a JavaScript.

[fflate](https://github.com/101arrowz/fflate) se incluye localmente para crear los kits ZIP. Su aviso de licencia está en `frontend/src/features/download-project-kit/lib/archive.ts` y se conserva en el bundle; las otras dependencias y sus versiones están fijadas en `package-lock.json`.

Para previsualizar cambios de `dist/index.html`, `docker compose -f docker/compose.preview.yaml up --build -d --wait` sirve una instancia aislada en http://localhost:8765 con `dist/` montado en modo lectura (el HTML y los avisos de licencia) y `/api/` pasado al stack. Se detiene con `docker compose -f docker/compose.preview.yaml down`. La configuración principal en 8080 sirve su propia copia construida dentro de la imagen. La vista previa necesita ese stack levantado, porque se une a su red para llegar a la API, y comparte la sesión con 8080: las cookies no distinguen puertos.
