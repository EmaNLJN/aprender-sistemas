# Bug Fix: el límite por email del restablecimiento no sigue la identidad de la cuenta

- **Slug**: restablecimiento-identidad-email
- **Fixed**: 2026-12-23
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

El límite por email y el candado de `reset-password` usan la identidad del email según la colación, y el pedido rechaza un email que no entra en la columna.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `backend/api/app/Auth/Limiters.php` | modified | la clave sale de `EmailIdentity::keyOf`, con un tope de 255 caracteres y sin suponer que el email es texto |
| `backend/api/app/Http/Controllers/Auth/ResetPasswordController.php` | modified | el candado, con la misma clave |
| `backend/api/app/Http/Requests/ResetPasswordRequest.php` | modified | `max:255`, como el ingreso |
| `backend/api/AGENTS.md` | modified | la regla de la clave suma el restablecimiento |

## Tests Added or Updated

- `ResetPasswordTest` — un solo límite por email, con cuenta y sin ella; el candado; el tope de largo; y el email que no es texto.

## Deviations from Assessment

Ninguna.
