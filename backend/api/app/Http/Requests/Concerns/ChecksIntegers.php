<?php

namespace App\Http\Requests\Concerns;

use Closure;

trait ChecksIntegers
{
    private function mustBeInteger(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_int($value)) {
            $fail("El campo {$attribute} debe ser un entero.");
        }
    }

    private function mustBePositiveInteger(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_int($value) || $value < 1) {
            $fail("El campo {$attribute} debe ser un entero de 1 o más.");
        }
    }
}
