# ADR 0011 · La administración viaja en su propio módulo

- **Estado:** el usuario eligió separarla el 2026-12-28, al cerrar F14a. Los detalles de las decisiones 2 a 5 esperan su aprobación.
- **Relacionado:** cambia la decisión R25 de [C4](../../specs/008-c4-exposicion/research.md), que dejó todo el JavaScript en un módulo, y sigue la política del [ADR 0009](0009-exposicion-publica.md).

## Contexto

El navegador bajaba todo el taller para empezar: 1 487 894 caracteres con F14a, sobre un tope de 1 500 000. Unos 77 000 eran de la administración, que un alumno nunca abre. F14b, que suma pantallas a la administración, ya no entraba.

C4 conservó el módulo único porque las vistas legacy se cargaban con `import()`, en un orden que las comprobaciones evaluaban sobre la página construida. F10b retiró esas vistas y esas comprobaciones, así que el motivo terminó.

## Decisión

1. **Dos módulos.** El de arranque lleva el taller; `dist/assets/admin-<huella>.js`, el slice `pages/admin`. `frontend/src/app/account/use-admin-code.ts` lo pide con `import()` la primera vez que un admin abre `#administracion`, y lo conserva hasta que se cierra la página.
2. **Sólo la administración.** Las demás pantallas son del alumno y siguen en el arranque, así pasar de una a otra no espera a la red. Otro módulo pide su propia decisión: `qa/build-check.ts` exige exactamente estos dos.
3. **La hoja sigue siendo una.** Los estilos de la administración son unos 4 400 caracteres: no justifican otro archivo.
4. **Antes de pedir el archivo se le pregunta al servidor si contesta.** Hay navegadores que recuerdan un módulo que falló y no lo vuelven a pedir (Chromium 153, por ejemplo), así que pedirlo sin conexión lo arruinaría hasta recargar.
   - **No contesta:** se ofrece «Reintentar». Recargar sin conexión sacaría a la persona del taller, con los cambios que no llegó a enviar.
   - **Contesta, pero el archivo no llega:** lo más probable es que el taller se haya actualizado, porque una versión nueva borra los archivos de la anterior. Se ofrece «Recargar». Reintentar no alcanza: ese archivo ya no existe.

   Nunca se recarga sin preguntar, porque puede haber algo a medio escribir. La causa queda en la consola.
5. **Cada módulo con su tope.** El arranque conserva 1 500 000 caracteres y la administración tiene 150 000.

## Consecuencias

- El taller abre con 1 411 827 caracteres, 76 067 menos, para todos. La administración pesa 78 993.
- Un admin espera una descarga corta la primera vez que la abre, con un aviso mientras tanto. Si en ese rato pasa a otra parte de la página, el foco se queda donde lo puso. Nginx sirve el archivo con la misma caché larga que el resto de `/assets/`.
- La separación no protege nada: cualquiera puede bajar ese archivo si conoce su nombre. Los permisos los sigue controlando la API.
- `qa/seams-guard-check.ts` (R7) no deja que nada más nombre `pages/admin`, porque un `import` directo lo devolvería al arranque. `qa/build-check.ts` lo confirma sobre lo construido con tres textos de la administración.

## Alternativas descartadas

- **Subir el tope:** más rápido, pero cada alumno seguiría bajando pantallas que no va a ver, y el tope volvería a quedar corto.
- **Separar todas las vistas:** cada cambio de vista podría esperar a la red o fallar, y el alumno usa casi todas en la misma sesión.
- **Guardar los archivos de la versión anterior en el servidor:** evita la recarga después de una actualización, pero suma una limpieza que alguien tiene que operar, para un aviso que ve sólo un admin.
