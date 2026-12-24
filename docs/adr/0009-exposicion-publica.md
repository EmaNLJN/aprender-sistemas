# ADR 0009 · Exposición pública: certificado, respaldos y política del navegador

- **Estado:** aceptada. El usuario decidió Q1 a Q5 el 2026-10-06 y sus enmiendas el 2026-10-28; las verificaciones V1 a V4 las confirmaron el 2026-12-24.
- **Relacionado:** enmienda el punto «Exposición con certificado propio» del [ADR 0004](0004-backend-laravel-mysql-contenido-y-progreso.md) §1, que dejaba abierto quién termina TLS y con qué cliente, y completa el [ADR 0006](0006-modelo-de-datos-y-api-multiusuario.md) (los usuarios de MySQL y los respaldos). Es el ítem C4 de `specs/backend-multiusuario/roadmap.md`.

## Contexto

El ADR 0004 decidió publicar el taller desde un equipo propio, con un certificado de Let's Encrypt y cabeceras estrictas. Faltaba elegir las piezas y comprobar que funcionan juntas: el Nginx del taller corre sin privilegios y con el disco de sólo lectura, el editor de código agrega estilos mientras corre, y un respaldo que nunca se restauró no sirve.

## Decisión

1. **El certificado lo pide el propio Nginx,** con su módulo ACME (`nginx-module-acme` 0.4.1), y lo renueva sin reiniciar. El desafío por omisión es `http-01`; `tls-alpn-01` queda probado para una conexión sin puerto 80. El módulo se baja de nginx.org, fijado por sha256 y con su firma comprobada.
2. **Un modo público que se suma al local.** `docker/compose.public.yaml` agrega lo que cambia y `docker/public.sh` es la única forma documentada de usarlo. Son dos proyectos de Compose, con volúmenes distintos.
3. **La política del navegador no admite código en línea.** El build deja el JavaScript y los estilos en archivos aparte, y se retira `vite-plugin-singlefile`. Los estilos que agrega CodeMirror llevan un nonce nuevo en cada respuesta. Quedan permitidos los atributos `style`, que el editor usa para dibujar.
4. **Un usuario de MySQL por servicio,** con permisos por tabla, también en el modo local.
5. **Respaldos cifrados fuera del equipo.** Una copia por noche, cifrada con `age` para una clave cuya parte privada nunca está en el equipo, y subida con `rclone` a un almacenamiento compatible con S3 mediante una credencial que sólo agrega. Se conservan 35 días. El binlog no sale del equipo: se puede perder hasta un día.
6. **Nginx rechaza las escrituras que vienen de otro sitio** antes de que lleguen a PHP.

## Consecuencias

- Construir la imagen web necesita llegar a `nginx.org`, también en el modo local.
- `dist/index.html` ya no funciona solo: se sirve con `dist/assets/`.
- Una tabla nueva entra a la matriz de permisos (`qa/fixtures/mysql-roles.json` y `docker/mysql/db-grants.sql`) en el mismo cambio, y una ubicación de Nginx con cabeceras propias incluye `headers.conf`. Los checks lo exigen.
- Después de un pedido de certificado rechazado, el módulo espera hasta 24 horas: `public.sh retry-certificate` lo vuelve a pedir.
- Actualizar corta el servicio unos segundos, porque cada servicio tiene una sola réplica. La alta disponibilidad queda fuera del alcance.
- Si se pierde la clave privada, las copias no se pueden abrir.

## Alternativas descartadas

- **Caddy** delante de Nginx: otro proceso y otra configuración para lo que el módulo ya hace.
- **lego o certbot** en un contenedor aparte: hacen falta un volumen compartido y una recarga. Eran la salida si el módulo no corría en la imagen sin privilegios.
- **restic** para los respaldos: guarda la contraseña en el equipo y necesita permiso de borrado para podar.
- **Un nonce o un hash para los atributos `style`:** el navegador no los admite ahí, y sacarlos del editor no depende del taller.
