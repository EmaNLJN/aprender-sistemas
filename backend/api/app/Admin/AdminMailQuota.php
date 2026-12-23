<?php

namespace App\Admin;

use Illuminate\Support\Facades\RateLimiter;

final class AdminMailQuota
{
    private const WINDOW_SECONDS = 86400;

    /** Takes one mail of the admin's daily limit; false, and nothing taken, when none is left. */
    public function reserve(int $adminId): bool
    {
        if (RateLimiter::increment($this->keyOf($adminId), self::WINDOW_SECONDS) <= config()->integer('taller.mail.admin_daily_limit')) {
            return true;
        }
        $this->release($adminId);

        return false;
    }

    public function release(int $adminId): void
    {
        RateLimiter::decrement($this->keyOf($adminId), self::WINDOW_SECONDS);
    }

    public function availableIn(int $adminId): int
    {
        return RateLimiter::availableIn($this->keyOf($adminId));
    }

    private function keyOf(int $adminId): string
    {
        return 'admin-mail:'.$adminId;
    }
}
