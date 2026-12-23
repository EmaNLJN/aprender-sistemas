# Bug Verification: el inicial de rust-63 no compila

- **Slug**: rust-63-inicial-no-compila
- **Tested**: 2026-12-23
- **Assessment**: ./assessment.md
- **Fix**: ./fix.md
- **Result**: partial

## Summary

El fallo ya no se reproduce en el host y los checks locales pasan. Queda parcial hasta la verificación con `npm run api:audit` (imágenes del sandbox y runsc), que la corre el coordinador y todavía no tiene resultado acá.

## Checks Performed

| Check | Command / Action | Result | Notes |
|-------|------------------|--------|-------|
| Reproduction (post-fix) | plantilla real y `rustc` 1.97.0 del host, edición 2024 | pass | inicial: compila, 3 de 3 FAIL y termina; solución: 3 de 3 PASS |
| Auditoría en el sandbox | `npm run api:audit -- --exercise=rust-63` | not-run | la corre el coordinador |
| Regression suite | `npm run curriculum && npm run build && npm test` | pass | 67 archivos y 1047 pruebas de Vitest, además de los checks de `qa/` |
| Lint / type-check | `npm run lint`, `npm run format:check`, `git diff --check` | pass | lint sin errores (44 avisos de complejidad) |

## Output Excerpts

```text
antes:    inicial: error E0277 (`!` contra `i32`), no compila
después:  inicial: compila, 3 de 3 FAIL y termina; solución: 3 de 3 PASS
```

## Residual Risks

- El sandbox usa Rust 1.99 con gVisor; el host, Rust 1.97.0 sin él.

## Recommendation

No cerrar todavía: falta la corrida de `npm run api:audit` sobre `rust-63`.
