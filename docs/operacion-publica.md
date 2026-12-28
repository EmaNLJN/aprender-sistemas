# Operar el taller en internet

Esta guía es para quien publica el taller desde su propio equipo y lo mantiene andando. El modo local (`docker compose up`) no cambia: lo que sigue sólo vale para el público, que se maneja siempre con `sh docker/public.sh`. Las decisiones están en el [ADR 0009](adr/0009-exposicion-publica.md) y el detalle, en [`specs/008-c4-exposicion/`](../specs/008-c4-exposicion/spec.md).

## Antes de empezar

Necesitás:

- **Un equipo con Linux** prendido todo el tiempo, con Docker, Docker Compose y gVisor (`runsc`), que aísla el código de los alumnos ([ADR 0005](adr/0005-ejecucion-en-sandbox-propio.md)). En macOS, Docker reemplaza la dirección de quien entra y los límites por persona no funcionan: no lo publiques desde ahí.
- **Una conexión que reciba visitas.** La dirección que muestra una página de «cuál es mi IP» tiene que ser la misma que figura en tu router del lado de internet. Si no coinciden, el proveedor comparte la dirección entre varios clientes (CGNAT) y nadie puede entrar desde afuera.
- **El puerto 443 abierto en el router,** hacia este equipo. El 80 también, salvo que uses la alternativa de más abajo.
- **Un dominio** con un registro `A` que apunte a tu dirección. No agregues un registro `AAAA`: el taller sólo atiende por IPv4. Si tu dirección cambia, hace falta DNS dinámico.
- **Un lugar para los respaldos,** fuera de tu casa: un almacenamiento compatible con S3 con versiones activadas y borrado automático a los 35 días. Con dos credenciales: una que **sólo pueda agregar** archivos, para el taller, y otra que sólo pueda leer, para vos.
- **La hora del equipo sincronizada** (NTP). Con la hora corrida, el certificado puede no emitirse o parecer vencido.
- **El aviso de privacidad completo:** quién responde por los datos, su domicilio y su email. Hoy el texto es provisional.

### La clave de los respaldos

Las copias se cifran con una clave pública, y sólo se abren con la privada. Generala en **tu computadora, no en el equipo del taller**, con [`age`](https://github.com/FiloSottile/age):

```sh
mkdir -p ~/taller-respaldos
chmod 700 ~/taller-respaldos
age-keygen -o ~/taller-respaldos/clave-respaldos.txt
```

Esa carpeta queda **fuera del repositorio** a propósito: ahí van la clave, la credencial de lectura y, si algún día recuperás el taller, la copia sin cifrar.

El archivo tiene la clave privada y, en un comentario, la pública (`age1…`). Guardá dos copias del archivo en lugares distintos. **Si se pierde, ninguna copia se puede abrir.** Lo mejor es generar una segunda clave de reserva y guardarla aparte: el taller cifra para las dos.

## Configurar

En la raíz del repositorio:

```sh
sh backend/api/scripts/init-env.sh
```

Crea `.env` o le agrega los secretos que falten, sin tocar los que ya estaban. Después sumale a mano:

```sh
TALLER_DOMAIN=taller.ejemplo.com
ACME_CONTACT=vos@ejemplo.com
ACME_ACCEPT_TOS=yes
BACKUP_AGE_RECIPIENTS=age1primera…,age1reserva…
BACKUP_S3_ENDPOINT=https://…
BACKUP_S3_REGION=…
BACKUP_S3_BUCKET=…
BACKUP_S3_ACCESS_KEY_ID=…
BACKUP_S3_SECRET_ACCESS_KEY=…
```

`ACME_ACCEPT_TOS=yes` significa que aceptás los términos de Let's Encrypt, que es quien da el certificado. La credencial es la que sólo agrega. Si un valor tiene `$`, `#` o espacios, ponelo entre comillas simples: `BACKUP_S3_SECRET_ACCESS_KEY='abc$def'`.

| Opcional | Por omisión | Para qué |
| --- | --- | --- |
| `ACME_DIRECTORY_URL` | Let's Encrypt | La dirección de la autoridad. Para ensayar: `https://acme-staging-v02.api.letsencrypt.org/directory` |
| `ACME_CHALLENGE` | `http-01` | `tls-alpn-01` si tu proveedor bloquea el puerto 80. En ese caso sumá `PUBLIC_HTTP_BIND=127.0.0.1` |
| `BACKUP_TIME` | `06:00` | Hora del respaldo, en UTC: son las 3 de la mañana en Argentina |
| `BACKUP_HEARTBEAT_URL` | vacía | Una dirección de un monitor externo que se avisa después de cada respaldo |
| `BACKUP_HEARTBEAT_FAIL_URL` | vacía | La que se avisa si falla |
| `HSTS_MAX_AGE` | `300` | Ver «Subir la exigencia de HTTPS» |
| `LOG_MAX_SIZE`, `LOG_MAX_FILE` | `20m`, `10` | Cuánto registro guarda cada servicio |

Guardá una copia de `.env` fuera del equipo, en un lugar seguro: tiene las contraseñas, y `APP_KEY` hace falta para recuperar el taller.

Comprobá la configuración. Muestra todo con los secretos tapados:

```sh
sh docker/public.sh config
```

## La primera vez

1. **Construí las imágenes que ejecutan código.** Repetilo al menos una vez por semana.

   ```sh
   docker compose --profile sandbox-images build
   ```

2. **Comprobá el lugar de los respaldos.** Tiene que decir que puede escribir y sobrescribir, y que no puede leer, listar ni borrar:

   ```sh
   sh docker/public.sh probe-destination
   ```

3. **Ensayá con el certificado de prueba.** Poné en `.env` la dirección de ensayo de `ACME_DIRECTORY_URL`, comprobá que el dominio ya apunte a tu conexión y levantá:

   ```sh
   sh docker/public.sh up
   sh docker/public.sh status
   ```

   Un certificado de ensayo hace que el navegador avise que no es de confianza: es lo esperado. Si `status` dice que todavía no hay certificado, mirá «Problemas».

4. **Pasá al de verdad.** Borrá `ACME_DIRECTORY_URL` de `.env` y volvé a correr `sh docker/public.sh up`.

5. **Creá tu cuenta de administrador.** El comando imprime un enlace que se usa una sola vez:

   ```sh
   sh docker/public.sh artisan taller:invite vos@ejemplo.com --role=admin
   ```

   Después invitás a los alumnos desde «Tu cuenta», «Administrar el taller».

6. **Probá desde otra red,** por ejemplo desde el teléfono con los datos móviles: abrí el enlace, creá una cuenta y ejecutá un ejercicio.

7. **Probá restaurar** la primera copia (ver «Respaldos»). Un respaldo que nunca se restauró no es un respaldo.

## Actualizar

```sh
git pull
sh docker/public.sh deploy
```

Hace una copia de la base, y recién si salió bien aplica los cambios. Si las migraciones fallan, el taller anterior sigue atendiendo.

El sitio se corta unos 2 segundos mientras se reemplazan los servicios. Cuando cambia la configuración de la base, son unos 4 segundos más. Hacelo a una hora tranquila.

Si un admin tenía el taller abierto desde antes, al entrar a la administración puede ver «No pudimos abrir la administración. Recargá la página: puede que el taller se haya actualizado.». Con «Recargar» queda al día.

## Ver cómo está

```sh
sh docker/public.sh status
```

Muestra los días que le quedan al certificado, el último respaldo, la última restauración probada y los fallos. Termina con 0 si está todo bien, 1 si hay algo que atender y 2 si no pudo consultar. Corrélo una vez por semana y después de cada actualización.

`status` no avisa solo: para enterarte de una caída hace falta un monitor de afuera. Alcanza con uno que pida `https://<tu dominio>/healthz` cada pocos minutos y mire el vencimiento del certificado, y otro que espere el aviso de `BACKUP_HEARTBEAT_URL` una vez por día.

Los registros, enteros o de un servicio:

```sh
sh docker/public.sh logs
sh docker/public.sh logs taller
```

Los de `taller` incluyen la dirección IP de quien entra, que es un dato personal. Se guardan hasta llenar `LOG_MAX_FILE` archivos de `LOG_MAX_SIZE` por servicio.

## Subir la exigencia de HTTPS

HSTS le dice al navegador «a este sitio entrá siempre por HTTPS», durante el tiempo que indica `HSTS_MAX_AGE`. Si algo falla con el certificado mientras ese plazo corre, **nadie puede entrar, ni aceptando el riesgo**. Por eso se sube de a poco: cambiá el valor en `.env` y corré `sh docker/public.sh up`.

| Escalón | `HSTS_MAX_AGE` | Cuándo |
| --- | --- | --- |
| 1 | `300` | Al abrir |
| 2 | `86400` | Cuando probaste el taller entero desde afuera y anda bien |
| 3 | `604800` | Después de ver una renovación sin cortes |
| 4 | `31536000` | Después de la primera renovación natural, a los dos meses |

Ante cualquier problema con el certificado, bajá un escalón. Los navegadores que ya entraron recuerdan el plazo anterior hasta que vence.

## Respaldos

Cada noche el taller copia la base, la cifra y la sube. El equipo no puede leer ni borrar lo que ya subió, así que quien entre a él no puede destruir las copias. Se conservan 35 días. Como mucho, se pierde lo de un día.

Una copia en el momento:

```sh
sh docker/public.sh backup
```

### Probar que se puede restaurar

Una vez por mes, en **tu computadora**, que es la que tiene la clave privada. Necesita Docker y el repositorio, y no toca el taller: usa una base que crea y borra.

Creá `~/taller-respaldos/lectura.env` con la credencial de lectura:

```sh
RESTORE_S3_ENDPOINT=https://…
RESTORE_S3_REGION=…
RESTORE_S3_BUCKET=…
RESTORE_S3_ACCESS_KEY_ID=…
RESTORE_S3_SECRET_ACCESS_KEY=…
```

Si cambiaste `BACKUP_S3_PREFIX`, sumá `RESTORE_S3_PREFIX` con el mismo valor.

```sh
sh backend/api/scripts/restore-check.sh --identity ~/taller-respaldos/clave-respaldos.txt \
  --remote-env ~/taller-respaldos/lectura.env
```

Baja la última copia, la abre, la restaura, la compara con lo que había en el taller y vuelve a borrar las cuentas que se habían eliminado. La última línea es el resultado, por ejemplo `2026-12-24 completa 388096 21 ok`. Anotala en el taller, y `status` la va a mostrar:

```sh
sh docker/public.sh restore-record completa 388096 21 ok
```

La otra parte comprueba que se pueda volver a un momento exacto. Va **en el equipo del taller**, sin la clave, y no cambia nada: hace una copia temporal que borra al terminar y abre 20 sesiones de prueba.

```sh
sh backend/api/scripts/restore-check.sh --pitr --source-project taller-publico --allow-real-project \
  --resolve taller.ejemplo.com:443:127.0.0.1
```

Anotala igual, con `pitr` en lugar de `completa`.

## Recuperar el taller a partir de una copia

Para cuando se rompió el disco o la base. No es la prueba mensual: esto carga el taller de verdad.

Necesitás:

- el equipo del taller, con Docker, gVisor, el repositorio y el `.env` (o su copia: con la misma `APP_KEY`);
- otra máquina, con Docker, el repositorio, la clave privada de los respaldos y la credencial de lectura del destino. La clave privada no se copia al equipo del taller.

Con una copia sola se vuelve al momento en que se hizo: se pierde lo posterior (como mucho un día, si el respaldo nocturno venía andando). Las cuentas suprimidas se vuelven a borrar con los libros de las copias posteriores: sólo vuelven las que se suprimieron después de la última copia.

### 1. Bajar y descifrar, en la máquina que tiene la clave

`lectura.env` es el mismo de la prueba mensual.

```sh
sh backend/api/scripts/restore-check.sh --identity ~/taller-respaldos/clave-respaldos.txt \
  --remote-env ~/taller-respaldos/lectura.env --export ~/taller-respaldos/copia
```

Toma la copia más nueva, la descifra en `~/taller-respaldos/copia` y la restaura de prueba. Seguí sólo si la última línea termina en `ok`, si no hay avisos y si `cuentas en la copia` es un número razonable.

Si lo que hay que deshacer es un error (un borrado, una migración mala), la copia más nueva puede ser posterior al error. Elegí una anterior con `--object AAAA-MM/taller-AAAAMMDDTHHMMSSZ-xxxxxxxx.tar.age`; los nombres los ves en la consola del proveedor. Baja además todas las copias posteriores, sólo para sumar sus libros de supresiones, así que puede tardar. Si alguna no se puede abrir, falla y la nombra: si está dañada, borrala desde la consola del proveedor y repetí.

### 2. Llevar la copia al equipo del taller

```sh
scp -r ~/taller-respaldos/copia usuario@equipo:~/copia
```

`copia` tiene los datos personales de todas las cuentas, sin cifrar. Queda en las dos máquinas hasta que la borres (paso 6).

### 3. Cortar el tráfico y apartar la base vieja, en el equipo del taller

Desde la raíz del repositorio:

```sh
sh docker/public.sh down
```

Si el volumen de la base todavía existe, copialo antes de borrarlo: `restore.sh` no carga sobre una base con tablas, y de esa copia puede salir lo posterior al respaldo.

```sh
docker volume create taller-mysql-old
docker run --rm --network none -v taller-publico_mysql-data:/from:ro -v taller-mysql-old:/to \
  --entrypoint cp "$(sed -n 's/^x-mysql-image: &mysql-image //p' docker/compose.yaml)" -a /from/. /to/
docker volume rm taller-publico_mysql-data
```

No borres el volumen si la copia dio error.

### 4. Cargar

**Si es un equipo nuevo,** antes de cargar:

- Borrá la línea `EXECUTOR_DOCKER_GID` del `.env` que copiaste y corré `sh backend/api/scripts/init-env.sh`: ese número es de cada equipo.
- Construí las imágenes del sandbox: `docker compose --profile sandbox-images build`.
- Cambiá en el router a qué equipo van los puertos.
- **No corras `public.sh up` todavía.** El taller vacío haría enseguida una copia de una base vacía, que pasaría a ser la más nueva. Si ya lo corriste, elegí en el paso 1 la última copia del taller viejo con `--object`.

**Si lo que querés deshacer es una actualización que arruinó datos,** volvé primero a la versión anterior del repositorio y reconstruí. Si no, al cargar se vuelve a aplicar el mismo cambio:

```sh
git checkout <la versión anterior>
docker compose -p taller-publico -f compose.yaml -f docker/compose.public.yaml build
```

```sh
sh docker/restore.sh ~/copia
```

Levanta sólo `mysql`, carga la copia, crea las cuentas, corre las migraciones, aplica los permisos y reaplica las supresiones. Se niega si hay servicios corriendo o si la base ya tiene tablas, y no abre el tráfico. Si falla, no lo abras. Si falló después de empezar a cargar, borrá el volumen nuevo (`docker compose -p taller-publico -f compose.yaml -f docker/compose.public.yaml down` y `docker volume rm taller-publico_mysql-data`) y repetí.

### 5. Abrir y comprobar

```sh
sh docker/public.sh up
sh docker/public.sh status
```

Entrá con una cuenta que exista en la copia y mirá que esté su progreso. En un equipo nuevo, el certificado se pide otra vez, y el respaldo corre apenas arranca el servicio.

### 6. Borrar la copia descifrada

En las dos máquinas:

```sh
rm -rf ~/copia                      # en el equipo del taller
rm -rf ~/taller-respaldos/copia     # en la máquina que tiene la clave
```

En un disco SSD, `rm` no garantiza que los datos desaparezcan del soporte: por eso conviene que las dos máquinas tengan el disco cifrado. Cuando ya no necesites el volumen viejo: `docker volume rm taller-mysql-old`.

### Recuperar hasta un momento dado

Sólo sirve si el volumen viejo se puede leer: el binlog vive ahí, junto a la base, y nunca sale del equipo.

Hacé los pasos 1 a 3 y, en el paso 4:

```sh
sh docker/restore.sh ~/copia --binlog-volume taller-mysql-old --until '2026-12-24 15:30:00'
```

La hora es **UTC**. Carga la copia y aplica encima lo que pasó después, hasta esa hora. Igual que sin binlog, todas las personas vuelven a ingresar, y los correos y trabajos que estaban pendientes no se envían ni se repiten. Sin `--until` aplica todo lo que haya, incluido el error que quizás querés deshacer. Al terminar dice hasta qué momento llegó.

`--until` tiene que ser posterior a la copia: si el error es anterior a ella, elegí una copia más vieja con `--object` en el paso 1. Si el volumen no trae nada posterior a la copia, o no es el de esa base, sale con error.

Después de un corte de luz, el binlog queda sin cerrar: `restore.sh` aplica lo que está completo y descarta la operación que quedó a medias, aunque muestre un aviso en inglés (`WARNING`). Si además el archivo está dañado, sale con error y te dice con qué `--until` repetir; antes de repetir, borrá el volumen nuevo como en el paso 4.

Se puede:

- volver a justo antes de un borrado o de un cambio equivocado;
- recuperar lo hecho después del último respaldo, si se dañaron las tablas pero el binlog se lee.

No se puede:

- si se perdió el disco o se borró el volumen;
- si la copia tiene más de 7 días: el binlog se guarda 7 días;
- deshacer una sola cosa conservando lo posterior: se aplica todo hasta la hora elegida y nada de lo que vino después. Las supresiones que figuran en alguna copia posterior se vuelven a aplicar; las que se hicieron después de la última copia hay que hacerlas de nuevo.

## Problemas

**`status` dice que todavía no hay certificado.** Lo más común es que el dominio no apunte todavía a tu conexión, o que el router no deje pasar el 80. Corregilo y pedí otro:

```sh
sh docker/public.sh retry-certificate
```

Hace falta el comando: después de un pedido rechazado, el taller espera hasta 24 horas antes de volver a pedir. No lo repitas sin haber corregido algo, porque Let's Encrypt admite 5 intentos fallidos por hora. Mientras no hay certificado, el navegador muestra un error de conexión.

**Al certificado le quedan menos de 15 días.** Se renueva solo cuando le queda un tercio de su vida, y reintenta una vez por día. Si llegó a 15, algo lo impide: mirá `sh docker/public.sh logs taller` y buscá `acme`. Suele ser el puerto cerrado o el dominio apuntando a otro lado.

**Falla el respaldo.** `status` dice en qué paso. Si no pudo subir, la copia ya cifrada queda esperando y sale con la siguiente. Si el lugar de espera se llena, deja de copiar y lo avisa: no borra lo que espera.

**Un comando de Compose falla y nombra una variable.** Falta en `.env`. Corré `sh backend/api/scripts/init-env.sh`.

**Una clase entera entra a la vez y alguien ve «demasiados intentos».** Todos los que comparten una conexión cuentan juntos. El taller está pensado para que un aula de 40 abra a la vez, pero **crear cuentas tiene un límite más bajo: unas 5 por minuto por conexión.** Para el primer día, pediles que creen la cuenta desde su casa o de a poco.

## Cambiar un secreto

| Qué | Cómo |
| --- | --- |
| Las contraseñas de MySQL de cada servicio (`APP_DB_PASSWORD`, `RUNS_DB_PASSWORD`, `MAIL_DB_PASSWORD`, `MIGRATE_DB_PASSWORD`, `BACKUP_DB_PASSWORD` y `AUDIT_DB_PASSWORD`) | Cambiala en `.env` y corré `sh docker/public.sh grants` y, enseguida, `sh docker/public.sh up`. La base se reinicia y, entre un comando y el otro, el servicio que usa esa contraseña no llega a ella: hacelo a una hora tranquila |
| La credencial que sube los respaldos | Creá la nueva, cambiala en `.env`, corré `sh docker/public.sh up` y `probe-destination`, y recién entonces borrá la vieja |
| La clave de los respaldos | Sumá la pública nueva a `BACKUP_AGE_RECIPIENTS` y corré `sh docker/public.sh up`. Guardá la privada vieja 35 días más: las copias anteriores sólo se abren con ella |
| `APP_KEY` | Cambiala sólo si se filtró: cierra la sesión de todas las personas. Es `base64:` seguido de lo que imprime `openssl rand -base64 32`; después, `sh docker/public.sh up` |
| `MYSQL_ROOT_PASSWORD` | No la cambies en `.env`: la base la toma sólo al crearse, y con otra distinta `up` y `deploy` fallan |

**Si perdiste la clave privada,** las copias que ya subiste no se pueden abrir. Generá otra, cambiala en `BACKUP_AGE_RECIPIENTS`, corré `sh docker/public.sh up` y hacé una copia en el momento.

## Lo que conviene saber

- **La auditoría del currículo** (`npm run api:audit`) usa el mismo equipo que las ejecuciones de los alumnos. Corréla fuera de hora.
- **`down` no borra nada:** `sh docker/public.sh down` apaga el taller y conserva la base, el certificado y las copias que esperan. Nunca uses `docker compose down -v` sobre este proyecto.
- **El modo local y el público pueden convivir** en el mismo equipo: son dos proyectos con bases distintas.
- **Un ataque que sature tu conexión no se puede frenar desde acá.** Hay límites por dirección, medidos para que un aula de 40 entre a la vez desde la misma conexión, pero todo pasa por tu internet de casa.
