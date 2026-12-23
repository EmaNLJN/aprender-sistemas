# Bug Verification: los límites del ingreso no siguen la identidad de la cuenta

- **Slug**: ingreso-identidad-email
- **Tested**: 2026-12-23
- **Assessment**: ./assessment.md
- **Fix**: ./fix.md
- **Result**: verified

## Summary

Las seis pruebas que reproducían el fallo pasan, y la suite completa de la API está en verde.

## Checks Performed

| Check | Command / Action | Result | Notes |
|-------|------------------|--------|-------|
| Reproduction (post-fix) | `LoginTest`, `LoginThrottleTest` y `ResetPasswordTest` | pass | sin el arreglo fallan seis pruebas; con él, ninguna |
| Alternativas descartadas | las mismas pruebas con la clave por id de cuenta y con NFKC | pass | las dos variantes fallan |
| Clave y colación | todos los caracteres asignados, en MySQL 9.7 | pass | las mismas 142.399 clases por igualdad y por peso |
| Regression suite | `npm run api:test`, repartida en seis partes con su propia base | pass | 4049 pruebas (4033 antes) |
| Lint / type-check | `npm run api:format:check`, `npm run api:analyse`, `git diff --check` | pass | |

## Residual Risks

- Los contadores en curso al desplegar empiezan de cero.

## Recommendation

Cerrar.
