<?php

namespace App\Admin;

use App\Support\Quota;

final class AdminMailQuota
{
    private const WINDOW_SECONDS = 86400;

    public function __construct(private Quota $quota) {}

    /** Takes one mail of the admin's daily limit; false, and nothing taken, when none is left. */
    public function reserve(int $adminId): bool
    {
        return $this->quota->take($this->keyOf($adminId), config()->integer('taller.mail.admin_daily_limit'), self::WINDOW_SECONDS);
    }

    public function release(int $adminId): void
    {
        $this->quota->release($this->keyOf($adminId));
    }

    public function availableIn(int $adminId): int
    {
        return $this->quota->availableIn($this->keyOf($adminId));
    }

    private function keyOf(int $adminId): string
    {
        return 'admin-mail:'.$adminId;
    }
}
