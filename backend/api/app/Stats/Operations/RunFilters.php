<?php

namespace App\Stats\Operations;

use Carbon\CarbonImmutable;

final readonly class RunFilters
{
    public function __construct(
        public ?string $status,
        public ?int $userId,
        public ?string $exerciseId,
        public ?CarbonImmutable $since,
        public ?string $cursor,
        public int $perPage,
    ) {}
}
