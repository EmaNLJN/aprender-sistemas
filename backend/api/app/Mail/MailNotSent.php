<?php

namespace App\Mail;

use ReflectionClass;
use RuntimeException;
use Throwable;

final class MailNotSent extends RuntimeException
{
    private function __construct(string $message, private readonly string $reason)
    {
        parent::__construct($message);
    }

    public static function from(Throwable $error): self
    {
        $reason = (new ReflectionClass($error))->getShortName().' '.$error->getCode();

        return new self("El proveedor no aceptó el correo: {$reason}.", $reason);
    }

    /** Not the provider's doing: the message blames the workshop, and quotes the error no more than the other one. */
    public static function notPrepared(Throwable $error): self
    {
        $reason = (new ReflectionClass($error))->getShortName().' '.$error->getCode();

        return new self("No se pudo preparar el correo por un error del taller: {$reason}.", $reason);
    }

    /** A query error names the address in its message, and failed_jobs keeps that message verbatim. */
    public static function recoveryNotPrepared(Throwable $error): self
    {
        $reason = (new ReflectionClass($error))->getShortName().' '.$error->getCode();

        return new self("No se pudo armar la recuperación: {$reason}.", $reason);
    }

    public static function unavailable(): self
    {
        return new self('El taller está en modo sólo link: el correo no se mandó.', 'unavailable');
    }

    public function cause(): string
    {
        return $this->reason;
    }
}
