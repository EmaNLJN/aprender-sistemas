# Tu kernel

Llegaste hasta acá con funciones que simulaban una computadora. Lo que hay en este kit es un kernel de verdad, de 64 bits. Arranca en QEMU, una computadora hecha de software que corre adentro de la tuya. Está casi todo escrito. **Faltan seis funciones, y son tuyas.** La mayoría se parece mucho a algo que ya resolviste en el taller.

No hay riesgo para tu computadora: pase lo que pase, lo único que se cuelga es la ventana de QEMU.

## Antes de empezar

Hacen falta tres cosas:

1. **Rust,** desde [rustup.rs](https://rustup.rs). Si ya lo tenés, `rustup update` lo pone al día.
2. **QEMU:**
   - Ubuntu o Debian: `sudo apt install qemu-system-x86`
   - Fedora: `sudo dnf install qemu-system-x86`
   - Mac, con [Homebrew](https://brew.sh): `brew install qemu`
   - Windows: el instalador de [qemu.org](https://www.qemu.org/download/#windows). Después hay que decirle a Windows dónde quedó: buscá «variables de entorno» en el menú de inicio, abrí `Path` y agregá la carpeta donde se instaló, que suele ser `C:\Program Files\qemu`.
3. **Un editor de código,** como [VS Code](https://code.visualstudio.com). No sirve Word, ni nada que guarde letras con formato.

## Arrancarlo

La terminal es una ventana donde se escriben órdenes. Se llama Terminal en Mac y en Linux, y PowerShell en Windows. Tiene que estar parada en esta carpeta, la que tiene el archivo `Cargo.toml`. Lo más fácil es abrir la carpeta con VS Code, y elegir **Terminal → Nueva terminal**. Si la tenías abierta de antes de instalar Rust o QEMU, cerrala y abrí otra.

Ahí, escribí esto y apretá Enter:

```sh
cargo run
```

La primera vez, Rust baja una pieza que le falta para compilar sin sistema operativo. Después se abre una ventana, y el kernel te dice qué falta:

```text
El kernel se frenó en src/tu_kernel.rs, línea 10
not yet implemented: etapa 1, la pantalla
```

Eso no es un error: es tu primera etapa. Lo mismo aparece en la terminal, por si la ventana te queda chica. Para terminar, cerrá la ventana, o apretá Control + C en la terminal.

El trabajo es siempre igual: completás una función en `src/tu_kernel.rs`, corrés `cargo run`, y el kernel llega un poco más lejos. Antes de usar cada función la prueba con unos ejemplos, y si alguno no da, te muestra qué entregó y qué se esperaba.

## Las seis etapas

### 1. La pantalla

**En el taller:** «Una letra en la pantalla». **Qué cambia:** la lista `pantalla` ya no es de mentira. Es la memoria de la placa de video, a partir de la casa 753664, y lo que escribís ahí se ve.

**Cuando ande:** aparece el título, y todo lo que se escriba de ahí en más pasa por tu función, letra por letra.

**Para jugar:** en `src/main.rs`, cambiá el título por tu nombre.

### 2. La tabla

**En el taller:** «Todo en un solo número». **Qué cambia:** los cuatro números que da tu función van a una tabla que el procesador lee de verdad. Desde ese momento, él decide quién manda.

**Cuando ande:** el kernel cuenta en qué ring está corriendo. No lo sabe de memoria: se lo pregunta al procesador.

**Para pensar:** ¿qué pasaría si los programas usaran el mismo renglón que el kernel? En la etapa 5 lo vas a probar.

### 3. El timbre

**En el taller:** todo el tema «El timbre». **Qué cambia:** acá hay algo nuevo. El procesador pide la dirección de cada puerta cortada en tres. Viene de cuando las direcciones eran más cortas: al crecer, los cables nuevos se pusieron donde quedaba lugar. Hay que cortarla como cortabas una orden en «Una orden es un número»: con divisiones y restos.

**Cuando ande:** se ven cinco «tic», uno por uno. El reloj interrumpe al kernel veinte veces por segundo, y se muestra uno de cada cinco.

**Para romper:** en `src/maquina/timbres.rs`, sacá la línea de adentro de `ya_atendi`. ¿Cuántas veces suena el reloj ahora? ¿Alcanza para ver un «tic»?

### 4. Las páginas

**En el taller:** «Tres preguntas en cada página». **Qué cambia:** allá contestabas si se podía usar una página. Acá decidís vos los permisos. Estas páginas son grandes, de 2 MB, y alcanzan dos: la 0 para el kernel, y la 1 para los programas.

**Cuando ande:** no se ve casi nada, y es buena señal. Entre una orden y la siguiente, el procesador pasó a usar tu mapa, y el kernel siguió como si nada.

**Para pensar:** ¿qué pasaría si la página 0 no estuviera en el mapa? La función que prueba tus números, en `src/maquina/revisar.rs`, está ahí para que no lo descubras con un reinicio.

### 5. Los pedidos

**En el taller:** «Un pedido con número» y «No le creas la dirección». **Qué cambia:** hay un programa de verdad, corriendo en ring 3, que toca el timbre 128 para pedirte algo. Y esta vez su memoria no empieza en 0: hay que mirar las dos puntas.

**Cuando ande:** el programa saluda. Después intenta que le muestres 8 letras de la memoria del kernel, y cuenta que le dijiste que no.

**Para jugar:** en `src/maquina/programas.s`, cambiá el saludo.

**Para romper:** en `src/maquina/tabla.rs`, en la línea de `TABLA[4]`, que es la de los programas, poné `permisos(0, true)`. ¿Qué timbre suena? ¿De quién fue la culpa? Después dejala como estaba.

### 6. El tramposo

**En el taller:** «¿En nombre de quién?», donde los últimos cables de un número decían un nivel. **Qué cambia:** arranca otro programa, que no pide nada: escribe directo en la memoria del kernel. El procesador lo frena, gracias a tu mapa, y te pregunta qué hacer.

**Cuando ande:** el tramposo se cierra, y el kernel sigue. Al final podés escribir con el teclado: cada letra es un timbre que atiende tu kernel.

**Para romper:** en `src/maquina/timbres.rs`, adentro del `for` de `preparar`, agregá `if i == 14 || i == 8 { continue; }`. Ya sabés qué va a pasar: lo viste en «Una falla adentro de otra». La ventana se cierra sola, porque una computadora de verdad se reiniciaría.

## Y ahora, ¿qué?

Ya no hay consignas. Algunas ideas, de menor a mayor:

- **Mayúsculas.** `src/maquina/teclado.rs` no conoce Shift. En «El teclado no manda letras» hiciste la función que falta. Entre una tecla y otra hay que recordar si Shift está apretado: mirá cómo hace `CURSOR`, en `src/maquina/pantalla.rs`, para no olvidarse por dónde iba.
- **Otro pedido.** Que el 2 entregue cuántos tics pasaron. ¿Qué número recibe el programa, y en qué registro?
- **Dos programas a la vez.** Con el reloj andando, y lo que hiciste en «Una foto antes de levantar la mesa» y «La ronda de mate», se puede. Es la idea más difícil de esta lista, y la más linda.

## Si algo sale mal

| Qué pasa | Qué mirar |
| --- | --- |
| `cargo: command not found` | Falta Rust, o la terminal es de antes de instalarlo: abrí otra. |
| `could not find Cargo.toml` | La terminal está en otra carpeta. |
| `could not execute process qemu-system-x86_64` | Falta QEMU, o su carpeta no está en el `PATH`. |
| `can't find crate for core` | Falta la pieza que Rust baja la primera vez: `rustup target add x86_64-unknown-none`. |
| El mouse quedó atrapado en la ventana | Control + Alt + G lo suelta. En Mac, Control + Option + G. |
| Arreglaste algo, y sigue roto | Si copiaste un archivo viejo, Rust no se da cuenta de que cambió: `cargo clean`, y otra vez. |
| La ventana se cierra sola | Fue una falla adentro de otra adentro de otra. Deshacé lo último que cambiaste. |
| Se queda quieto en «Suena el reloj» | El timbre sonó una vez, y nadie avisó que lo atendió: mirá `ya_atendi`. |
| Se ve «no puedo seguir» | La falla fue del kernel, no de un programa. El número del timbre dice cuál: el 13 es de permisos, y el 14, de páginas. |

## Cómo está armado

- `src/tu_kernel.rs`: tus seis funciones.
- `src/main.rs`: lo que hace el kernel, en orden.
- `src/maquina/`: todo lo que habla con el procesador, ya hecho y comentado. Hay un archivo por tema.
- `kernel.ld`: en qué parte de la memoria va cada cosa.
- `solucion/tu_kernel.rs.txt`: una solución, para comparar cuando termines. Es un texto, y no se compila.

## Qué es de verdad, y qué falta

Es un kernel de verdad: arranca solo, sin ningún sistema debajo, y usa los rings, los timbres y las páginas del procesador. Pero es mínimo. Corre un programa por vez, no lee discos, no reparte memoria y sólo conoce la pantalla de texto. QEMU lo arranca de una forma directa: para usarlo en una computadora real haría falta, además, un programa de arranque. Y por dentro usa `unsafe`, que ya viste en «Sin red»: un kernel lo necesita, porque habla con el procesador sin nadie en el medio. Tus seis funciones, no.

## Para leer más

- [OSDev](https://wiki.osdev.org/), la enciclopedia de quienes escriben kernels, en inglés.
- [Writing an OS in Rust](https://os.phil-opp.com/), un libro gratuito que sigue por este camino, en inglés.
- [La documentación de QEMU](https://www.qemu.org/docs/master/), en inglés.
