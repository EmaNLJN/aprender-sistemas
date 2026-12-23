# Bug Fix: los límites del ingreso no siguen la identidad de la cuenta

- **Slug**: ingreso-identidad-email
- **Fixed**: 2026-12-23
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

El bloqueo por cuenta y el límite por email y red usan como clave la identidad del email según la colación de `users.email`, exista o no la cuenta.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `backend/api/app/Auth/EmailIdentity.php` | added | `keyOf`: el sha256 del peso del email en la colación |
| `backend/api/app/Auth/AccountLockout.php` | modified | el contador y su candado usan `EmailIdentity::keyOf` |
| `backend/api/app/Auth/LoginThrottle.php` | modified | el límite por email y red, igual |
| `backend/api/app/Auth/LoginPipeline.php`, `PasswordProof.php` | modified | `$emailKey` pasa a `$email`: es el email canónico, no una clave |
| `backend/api/AGENTS.md` | modified | la regla de la clave |

## Tests Added or Updated

- `LoginTest` — el bloqueo y la cuenta de fallos compartidos, con cuenta y sin ella, y las mismas consultas en los dos casos.
- `LoginThrottleTest` — un solo contador por email y red.
- `ResetPasswordTest` — restablecer la contraseña limpia el bloqueo.
- `EmailIdentityTest` — dos emails comparten la clave exactamente cuando `users.email` encuentra la misma cuenta.
- `AccountLockoutTest` — las dos pruebas que fijaban la clave anterior.

## Deviations from Assessment

Ninguna.
