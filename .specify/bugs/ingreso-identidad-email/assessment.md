# Bug Assessment: los límites del ingreso no siguen la identidad de la cuenta

- **Slug**: ingreso-identidad-email
- **Created**: 2026-12-23
- **Source**: pasted text (informe del usuario)
- **Verdict**: valid
- **Severity**: high

## Report (verbatim or summarized)

El bloqueo por cuenta del ingreso (C3a) usa como clave el texto canónico del email que manda el cliente, pero la cuenta se busca en MySQL con la colación de `users.email`, que iguala más textos que esa forma canónica.

## Symptom

El contador de fallos y el bloqueo se llevan por el texto del email y no por la cuenta que ese texto encuentra. FR-013 de `specs/004-c3-identidad-acceso/spec.md` pide un único contador por cuenta.

## Reproduction

La fijan las pruebas de `LoginTest`, `LoginThrottleTest` y `ResetPasswordTest` listadas en [fix.md](./fix.md), que fallan sin el arreglo.

## Suspected Code Paths

- `backend/api/app/Auth/AccountLockout.php` — la clave del contador y la del candado salen del sha256 del texto.
- `backend/api/app/Auth/LoginThrottle.php` — la clave del límite por email y red, igual.
- `backend/api/app/Auth/LoginPipeline.php` — busca la cuenta con la colación y pasa el texto como clave.

## Root Cause Hypothesis

Dos definiciones de «el mismo email»: la de PHP (`Email::canonical`: recorte, NFC y minúsculas) para la caché y la de MySQL (`utf8mb4_0900_as_ci`) para la cuenta. La segunda es más amplia. Confianza: alta, medida contra MySQL 9.7.

## Proposed Remediation

**Preferred**: la clave es la identidad del email según la misma colación, `sha256(WEIGHT_STRING(email COLLATE utf8mb4_0900_as_ci))`, exista o no la cuenta. La resuelven `AccountLockout` y `LoginThrottle` adentro, para que ningún llamador pueda pasar una clave armada con el texto.

**Alternatives**:

- **El id de la cuenta cuando existe, y el texto cuando no.** Descartada: el contador se comportaría distinto con cuenta y sin ella, y esa diferencia revelaría qué emails tienen una, justo lo que FR-013 evita.
- **Normalizar a NFKC en `Email::canonical`.** Descartada: medida sobre todos los caracteres asignados, NFKC no cubre todo lo que iguala la colación, así que el problema seguiría abierto. Además cambia el dato y no sólo la clave: un email nuevo se guardaría distinto de como se escribió, y en una cuenta ya guardada con caracteres de compatibilidad cambiarían la huella de los registros (`EmailFingerprint`) y la de los links de verificación emitidos, y alguna podría dejar de encontrarse. Corregirlo pediría migrar `users`, `invitations` y `password_reset_tokens`.
- **Una tabla de contadores con la colación del email.** Descartada: guardaría en claro emails tipeados que hoy sólo quedan como hash, y suma migración, permisos y poda.

**Files likely to change**:
- `backend/api/app/Auth/EmailIdentity.php` (nuevo), `AccountLockout.php` y `LoginThrottle.php`

**Tests to add or update**:
- El bloqueo y el contador compartidos, con cuenta y sin ella; las mismas consultas en los dos casos; y la clave contra la columna real.

## Risks & Considerations

- MySQL documenta `WEIGHT_STRING` como función de depuración, cuyo formato puede cambiar entre versiones. Un cambio de formato sólo reinicia contadores que viven como mucho 30 días, y `EmailIdentityTest` compara la clave con la columna real en cada corrida.
- Suma una consulta sin tabla por cada uso de la clave, igual con cuenta y sin ella.
- Los contadores en curso al desplegar empiezan de cero, porque cambia su clave. El taller todavía no está expuesto (C4).

## Open Questions

Ninguna.
