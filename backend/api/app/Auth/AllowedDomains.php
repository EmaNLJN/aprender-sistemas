<?php

namespace App\Auth;

use Illuminate\Support\Str;

final class AllowedDomains
{
    /** An empty list allows any domain. The comparison is exact, on the domain of the canonical email. */
    public function permits(string $canonicalEmail): bool
    {
        $allowed = config()->array('taller.registration.allowed_domains');

        return $allowed === [] || in_array(Str::afterLast($canonicalEmail, '@'), $allowed, true);
    }
}
