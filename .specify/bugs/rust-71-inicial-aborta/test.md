# Bug Verification: el inicial de rust-71 aborta

- **Slug**: rust-71-inicial-aborta
- **Tested**: 2026-12-23
- **Assessment**: ./assessment.md
- **Fix**: ./fix.md
- **Result**: verified

## Summary

El fallo ya no se reproduce en el host y los checks locales pasan y la auditoría con las imágenes del sandbox y runsc da verde.

## Checks Performed

| Check | Command / Action | Result | Notes |
|-------|------------------|--------|-------|
| Reproduction (post-fix) | plantilla real y `rustc` 1.97.0 del host, edición 2024 | pass | inicial: compila, 3 de 3 FAIL y termina; solución: 3 de 3 PASS |
| Auditoría en el sandbox | `npm run api:audit -- --exercise=rust-71` | pass | código 0: la solución aprueba y el inicial falla por sus pruebas, sin hallazgos ni avisos; compila en menos de 1 s de los 20 s del límite |
| Regression suite | `npm run curriculum && npm run build && npm test` | pass | 67 archivos y 1047 pruebas de Vitest, además de los checks de `qa/` |
| Lint / type-check | `npm run lint`, `npm run format:check`, `git diff --check` | pass | lint sin errores (44 avisos de complejidad) |

## Output Excerpts

```text
antes:    inicial: SIGABRT, ninguna prueba impresa
después:  inicial: compila, 3 de 3 FAIL y termina; solución: 3 de 3 PASS
```

## Residual Risks

- Ninguno conocido: la corrida usó Rust 1.99 con gVisor, como el sandbox del servicio.

## Recommendation

Cerrar.
