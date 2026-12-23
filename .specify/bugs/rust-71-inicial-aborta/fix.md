# Bug Fix: el inicial de rust-71 aborta

- **Slug**: rust-71-inicial-aborta
- **Fixed**: 2026-12-23
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

El `Drop` del inicial queda vacío, así un pánico del cuerpo no provoca un segundo pánico al desenrollar.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `content/rust/exercises/rust-71/starter.rs` | modified | `Drop` vacío; `todo!("liberar primero")` se conserva |

## Diff Highlights (optional)

```diff
-    fn drop(&mut self) { todo!() }
+    fn drop(&mut self) {}
```

## Tests Added or Updated

- Ninguna. La auditoría (`npm run api:audit`) es la prueba que detectó el fallo y la que lo fija.

## Local Verification

- Commands run: programa armado con la plantilla real y compilado con `rustc` 1.97.0 del host (`--edition 2024 --crate-type bin`), antes y después → antes reproduce el hallazgo; después el inicial da 3 de 3 `FAIL` y la solución 3 de 3 `PASS`.
- Manual checks: en `curriculum.meta.json` cambian `starterHash` y `contentHash` de `rust-71`; no cambia `gradingHash`.

## Deviations from Assessment

Ninguna.

## Follow-ups

- Verificar con `npm run api:audit` (la corre el coordinador).
