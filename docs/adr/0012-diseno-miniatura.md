# ADR 0012 · El diseño «Miniatura»

- **Estado:** aceptada por el usuario el 2026-12-28, que eligió el diseño entre maquetas y pidió programarlo entero en una sola entrega.
- **Relacionado:** la [spec 032](../../specs/032-r1-miniatura/spec.md). Reemplaza la condición «sin que el alumno note el cambio» de la [hoja de ruta del front](../../specs/front-react/roadmap.md), que valía para el port.

## Contexto

El port a React conservó el aspecto original a propósito: fondo crema, títulos en serif itálica, letra de 8 a 13 px y muchos recuadros antes de llegar al ejercicio. Con el port terminado, el usuario pidió otro diseño: moderno, minimalista sin ser pobre, y con algo que sorprenda.

Probó dos rondas de maquetas y eligió «Miniatura»: cada sección y cada tema es un edificio isométrico que explica la idea. Una pila es una torre donde sólo se toca el piso de arriba.

## Decisión

1. **Los edificios se dibujan con código.** `shared/ui/miniature` proyecta cajas, puertas, cúpulas y personas a un SVG. Una escena es una función que dibuja de atrás para adelante. Cambia con los datos (la persona sube un escalón, el proyecto suma un piso) y pesa menos que una imagen.
2. **Los colores viven en `styles.css`.** Las escenas usan las variables `--paint-*`, una por cara. No hay colores escritos en las escenas, salvo el pelo y la piel de las personas.
3. **Dos tipografías servidas por la propia web:** Urbanist y JetBrains Mono, sólo el subconjunto latino, 67 KB entre las dos y en archivos aparte. La política del [ADR 0009](0009-exposicion-publica.md) no cambia: `default-src 'self'` ya las permite, y ningún navegador le avisa a un tercero que alguien entró.
4. **La barra lateral se retira.** El menú pasa arriba, y en pantallas chicas detrás de un botón. El progreso, el estado del guardado y «Exportar mi progreso» van al pie de todas las páginas.
5. **Nada más chico que 15 px,** y zonas táctiles de 44 px o más.

## Consecuencias

- Un tema nuevo puede traer su edificio en `pages/lab/ui/scenes/`. Si no lo trae, se ve uno genérico.
- Las pruebas del navegador que fijaban el aspecto anterior cambian con el diseño. Las que fijan comportamiento, no.
- F15 (Tailwind) sigue sin decidir y ya no puede usar este número de ADR.

## Alternativas descartadas

- **Imágenes o ilustraciones de un banco:** no pueden cambiar con el progreso, y ninguna representa una lista o una tabla hash.
- **Una librería 3D:** pesa más que todo el taller y necesita WebGL para dibujar cajas.
- **Entregarlo en cinco PR:** cada uno espera unos veinte minutos de controles, y entre uno y otro la web mezcla los dos diseños.
