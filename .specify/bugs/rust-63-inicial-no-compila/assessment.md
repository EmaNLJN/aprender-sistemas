# Bug Assessment: el inicial de rust-63 no compila

- **Slug**: rust-63-inicial-no-compila
- **Created**: 2026-12-23
- **Source**: pasted text (informe de la auditoría B3, corrida completa de registro con runsc sobre el commit `a2d3dfd`)
- **Verdict**: valid
- **Severity**: medium

## Report (verbatim or summarized)

```text
HALLAZGO · rust-63 (rust, lab, completar) · inicial · compile_error · el código inicial no compila y el ejercicio no es de reparar
    diagnóstico:
      error[E0277]: can't compare `!` with `i32`
       --> /tmp/main.rs:9:70
```

Hallazgo `starter_compile_error`. La solución del mismo ejercicio pasa sus tres pruebas.

## Symptom

Quien ejecuta el código inicial sin cambiarlo ve un error de tipos del harness, ajeno a la consigna. Un inicial de `completar` tiene que compilar y fallar por sus pruebas (spec de B3, FR-006 y FR-007).

## Reproduction

1. Armar el programa de `rust-63` con `content/harness/rust.tpl` y el `starter.rs`.
2. Compilar con `rustc --edition 2024 --crate-type bin`.
3. Falla con E0277.

## Suspected Code Paths

- `content/rust/exercises/rust-63/starter.rs` — la macro expande sólo a `todo!(…)`, de tipo `!`, y las pruebas comparan `sumar!(…)` con un `i32`.

## Root Cause Hypothesis

La expansión no tiene un tipo concreto: en la edición 2024 queda `!`, que no se compara con `i32`. Confianza: alta.

## Proposed Remediation

**Preferred**: `todo!("expandir cada expresión") as i32` en el inicial (research.md de B3, R17). La expansión queda tipada y las pruebas fallan en ejecución.

**Alternatives** (optional):
- `let total: i32 = todo!("expandir cada expresión"); total`: también da 3 de 3 `FAIL`, con diez avisos en lugar de siete (R17).

**Files likely to change**:
- `content/rust/exercises/rust-63/starter.rs`

**Tests to add or update**:
- Ninguna: la auditoría (`npm run api:audit`) es la prueba que detecta esta regresión.

## Risks & Considerations

- Cambian `starter_hash` y `content_hash`; no cambia `grading_hash`, así que el progreso se conserva.

## Open Questions

Ninguna. El usuario decidió corregirlo cuando la auditoría lo confirmara (spec de B3, Q1).
