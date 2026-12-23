# Bug Fix: el inicial de rust-63 no compila

- **Slug**: rust-63-inicial-no-compila
- **Fixed**: 2026-12-23
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

La expansión de `sumar!` en el inicial pasa a tener tipo `i32`, así compila y falla por sus pruebas.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `content/rust/exercises/rust-63/starter.rs` | modified | `as i32` después del `todo!` |

## Diff Highlights (optional)

```diff
-        todo!("expandir cada expresión")
+        todo!("expandir cada expresión") as i32
```

## Tests Added or Updated

- Ninguna. La auditoría (`npm run api:audit`) es la prueba que detectó el fallo y la que lo fija.

## Local Verification

- Commands run: programa armado con la plantilla real y compilado con `rustc` 1.97.0 del host (`--edition 2024 --crate-type bin`), antes y después → antes reproduce el hallazgo; después el inicial da 3 de 3 `FAIL` y la solución 3 de 3 `PASS`.
- Manual checks: en `curriculum.meta.json` cambian `starterHash` y `contentHash` de `rust-63`; no cambia `gradingHash`.

## Deviations from Assessment

Ninguna.

## Follow-ups

- Verificar con `npm run api:audit` (la corre el coordinador).
