<?php

namespace App\Support;

use Illuminate\Contracts\Cache\Repository;
use Illuminate\Support\Facades\Cache;

/**
 * A count per key within a window that starts at the first take and is never moved by a release. It does not use
 * RateLimiter: after a release leaves its count at zero, its next hit restarts the count's lifetime but not the
 * one availableIn() reports.
 */
final class Quota
{
    /** Takes one unit; false, and nothing taken, when the window has none left. */
    public function take(string $key, int $limit, int $windowSeconds): bool
    {
        $this->store()->add($this->resetKey($key), now()->getTimestamp() + $windowSeconds, $windowSeconds);
        $this->store()->add($key, 0, $windowSeconds);
        if ((int) $this->store()->increment($key) <= $limit) {
            return true;
        }
        $this->release($key);

        return false;
    }

    public function release(string $key): void
    {
        $this->store()->decrement($key);
    }

    public function availableIn(string $key): int
    {
        $resetsAt = $this->store()->get($this->resetKey($key));

        return is_numeric($resetsAt) ? max(0, (int) $resetsAt - now()->getTimestamp()) : 0;
    }

    private function resetKey(string $key): string
    {
        return $key.':resets-at';
    }

    private function store(): Repository
    {
        $limiterStore = config('cache.limiter');

        return Cache::store(is_string($limiterStore) ? $limiterStore : null);
    }
}
