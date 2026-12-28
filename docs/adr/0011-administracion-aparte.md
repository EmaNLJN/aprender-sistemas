# ADR 0011 · La administración viaja en su propio módulo

- **Estado:** el usuario eligió separarla el 2026-12-28, al cerrar F14a. Los detalles de las decisiones 2 a 5 esperan su aprobación.
- **Relacionado:** cambia la decisión R25 de [C4](../../specs/008-c4-exposicion/research.md), que dejó todo el JavaScript en un módulo, y sigue la política del [ADR 0009](0009-exposicion-publica.md).

## Contexto

El navegador bajaba todo el taller para empezar: 1 487 894 caracteres con F14a, sobre un tope de 1 500 000. Unos 77 000 eran de la administración, que un alumno nunca abre. F14b, que suma pantallas a la administración, ya no entraba.

El módulo único tenía tres motivos, y los tres terminaron. Las vistas legacy se cargaban con `import()` en un orden que las comprobaciones evaluaban sobre la página construida, y F10b las retiró con esas comprobaciones. El HTML autónomo dejó de existir con C4.

## Decisión

1. **Dos módulos.** El de arranque lleva el taller; `dist/assets/admin-<huella>.js`, el slice `pages/admin`. `frontend/src/app/account/use-admin-code.ts` lo pide con `import()` la primera vez que un admin abre `#administracion`, y lo conserva hasta que se cierra la página.
2. **Sólo la administración.** Las demás pantallas son del alumno y siguen en el arranque, así pasar de una a otra no espera a la red. Otro módulo pide su propia decisión: `qa/build-check.ts` exige exactamente estos dos.
3. **La hoja sigue siendo una.** Los estilos de la administración pesan poco, y separarlos cambiaría el orden que fija `app/main-entry.spec.ts`.
4. **Si el archivo no llega, se ofrece recargar.** Una actualización del taller borra los archivos de la versión anterior, y una pestaña abierta desde antes pide uno que ya no está. No se reintenta sin recargar: hay navegadores que recuerdan el módulo que falló. Tampoco se recarga sin preguntar, porque la persona puede tener algo a medio escribir en otra parte del taller. Quien ya la había abierto en ese navegador no ve el aviso: el archivo sigue en su caché.
5. **Cada módulo con su tope.** El arranque conserva 1 500 000 caracteres y la administración tiene 150 000.

## Consecuencias

- El taller abre con 1 411 014 caracteres, 76 880 menos, para todos. La administración pesa 78 940.
- Un admin espera una descarga corta la primera vez que la abre, con un aviso mientras tanto. Nginx la sirve con la misma caché larga que el resto de `/assets/`.
- La separación no protege nada: cualquiera puede bajar ese archivo si conoce su nombre. Los permisos los sigue controlando la API.
- `qa/build-check.ts` comprueba que los textos de la administración no viajen en el arranque. Un `import` directo de `pages/admin` desde el arranque los devolvería, y el control falla.

## Alternativas descartadas

- **Subir el tope:** más rápido, pero cada alumno seguiría bajando pantallas que no va a ver, y el tope volvería a quedar corto.
- **Separar todas las vistas:** cada cambio de vista podría esperar a la red o fallar, y el alumno usa casi todas en la misma sesión.
- **Guardar los archivos de la versión anterior en el servidor:** evita la recarga después de una actualización, pero suma una limpieza que alguien tiene que operar, para un aviso que ve sólo un admin.
