# Bug Assessment: el inicial de rust-71 aborta

- **Slug**: rust-71-inicial-aborta
- **Created**: 2026-12-23
- **Source**: pasted text (informe de la auditoría B3, corrida completa de registro con runsc sobre el commit `a2d3dfd`)
- **Verdict**: valid
- **Severity**: medium

## Report (verbatim or summarized)

```text
HALLAZGO · rust-71 (rust, lab, completar) · inicial · runtime_error · signal 6 · el código inicial terminó con un error antes de mostrar las pruebas
    diagnóstico:
      thread caused non-unwinding panic. aborting.
```

Hallazgo `starter_runtime_error` (código de salida 134). La solución del mismo ejercicio pasa sus tres pruebas.

## Symptom

Quien ejecuta el código inicial sin cambiarlo ve que el proceso aborta y no ve el resultado de ninguna prueba. El inicial tiene que terminar y fallar por sus pruebas (spec de B3, FR-006 y FR-007).

## Reproduction

1. Armar el programa de `rust-71` con `content/harness/rust.tpl` y el `starter.rs`.
2. Compilar con `rustc --edition 2024 --crate-type bin` y ejecutar.
3. El proceso termina con SIGABRT sin imprimir ninguna prueba.

## Suspected Code Paths

- `content/rust/exercises/rust-71/starter.rs` — `Drop::drop` contiene `todo!()`.

## Root Cause Hypothesis

Un `todo!()` del cuerpo entra en pánico y, al desenrollar, `Drop` entra en otro pánico: Rust aborta y `catch_unwind` no puede atraparlo. Confianza: alta.

## Proposed Remediation

**Preferred**: `fn drop(&mut self) {}` en el inicial, conservando `todo!("liberar primero")` (research.md de B3, R17). Las pruebas fallan sin abortar y completar `Drop` sigue siendo tarea de quien aprende.

**Files likely to change**:
- `content/rust/exercises/rust-71/starter.rs`

**Tests to add or update**:
- Ninguna: la auditoría (`npm run api:audit`) es la prueba que detecta esta regresión.

## Risks & Considerations

- Un `Drop` vacío no marca con `todo!` que falta completarlo; la consigna ya lo pide («Completá Drop y la destrucción opcional»).
- Cambian `starter_hash` y `content_hash`; no cambia `grading_hash`, así que el progreso se conserva.

## Open Questions

Ninguna. El usuario decidió corregirlo cuando la auditoría lo confirmara (spec de B3, Q1).
