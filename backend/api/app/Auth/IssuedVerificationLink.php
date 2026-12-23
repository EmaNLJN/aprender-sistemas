<?php

namespace App\Auth;

use Carbon\CarbonImmutable;

final readonly class IssuedVerificationLink
{
    public function __construct(public string $url, public CarbonImmutable $expiresAt) {}
}
