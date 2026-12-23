# Bug Assessment: el límite por email del restablecimiento no sigue la identidad de la cuenta

- **Slug**: restablecimiento-identidad-email
- **Created**: 2026-12-23
- **Source**: pasted text (revisión de los demás límites por email pedida con [ingreso-identidad-email](../ingreso-identidad-email/assessment.md))
- **Verdict**: valid
- **Severity**: low

## Report (verbatim or summarized)

`POST /api/auth/reset-password` lleva su límite por email y su candado con el texto canónico del email, mientras la cuenta y su token se buscan con la colación de `users.email`.

## Symptom

El límite de 5 pedidos por minuto por email (FR-026 de `specs/004-c3-identidad-acceso/spec.md`) y el candado que hace al token de un solo uso pueden no ser uno solo por cuenta. El impacto es bajo: el token es aleatorio y sigue el límite de 10 por minuto por red.

## Reproduction

La fijan las pruebas de `ResetPasswordTest` listadas en [fix.md](./fix.md), que fallan sin el arreglo.

## Suspected Code Paths

- `backend/api/app/Auth/Limiters.php` — el limitador `reset-password` arma la clave con el texto, y lee el email antes de la validación.
- `backend/api/app/Http/Controllers/Auth/ResetPasswordController.php` — el candado, igual.
- `backend/api/app/Http/Requests/ResetPasswordRequest.php` — no pone tope al largo del email, a diferencia del ingreso.

## Root Cause Hypothesis

La misma de `ingreso-identidad-email`: dos definiciones de «el mismo email». Confianza: alta.

## Proposed Remediation

**Preferred**: `EmailIdentity::keyOf` en el límite y en el candado. Como el límite corre antes de la validación y ahora consulta la base, usa como mucho los 255 caracteres de la columna, y la validación rechaza un email más largo.

**Files likely to change**:
- Los tres de arriba.

**Tests to add or update**:
- `ResetPasswordTest`: un solo límite y un solo candado, con cuenta y sin ella, y el tope de largo.

## Risks & Considerations

- Un email de más de 255 caracteres pasa de 422 en `token` a 422 en `email`. Ninguna cuenta puede tenerlo.
- `email` con un valor que no es texto respondía 500, porque el límite lo leía antes de la validación. Pasa a 422.

## Open Questions

Ninguna.
