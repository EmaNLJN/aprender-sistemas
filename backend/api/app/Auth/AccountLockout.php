<?php

namespace App\Auth;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use LogicException;

final class AccountLockout
{
    private const FIRST_LOCKED_FAIL = 10;

    private const FIRST_LOCK_SECONDS = 60;

    private const MAX_LOCK_SECONDS = 900;

    private const LOCK_SECONDS = 5;

    private const LOCK_WAIT_SECONDS = 2;

    private const FORGET_AFTER_SECONDS = 86400;

    private const FORGET_PERMANENT_AFTER_SECONDS = 30 * 86400;

    public function state(string $email): LockoutState
    {
        return $this->stateUnder(EmailIdentity::keyOf($email));
    }

    public function recordFailure(string $email): LockoutState
    {
        $identity = EmailIdentity::keyOf($email);
        $lock = Cache::lock('login:account-lock:'.$identity, self::LOCK_SECONDS);
        $state = null;
        $lock->block(self::LOCK_WAIT_SECONDS, function () use ($email, $identity, &$state) {
            $state = $this->writeNextFailure($email, $identity);
        });

        return $state ?? throw new LogicException('The lockout state was not written.');
    }

    public function clear(string $email): void
    {
        Cache::forget($this->cacheKey(EmailIdentity::keyOf($email)));
    }

    private function stateUnder(string $identity): LockoutState
    {
        $stored = Cache::get($this->cacheKey($identity));

        if (is_array($stored) && is_int($stored['fails'] ?? null) && is_int($stored['lockedUntil'] ?? null)) {
            return new LockoutState($stored['fails'], $stored['lockedUntil']);
        }

        return new LockoutState(0, 0);
    }

    private function writeNextFailure(string $email, string $identity): LockoutState
    {
        $fails = $this->stateUnder($identity)->fails + 1;
        $now = now()->getTimestamp();
        $permanent = $fails >= LockoutState::PERMANENT_AT;
        $keptFor = $permanent ? self::FORGET_PERMANENT_AFTER_SECONDS : self::FORGET_AFTER_SECONDS;
        $lockedUntil = match (true) {
            $permanent => $now + self::FORGET_PERMANENT_AFTER_SECONDS,
            $fails >= self::FIRST_LOCKED_FAIL => $now + $this->lockSeconds($fails),
            default => 0,
        };

        Cache::put($this->cacheKey($identity), ['fails' => $fails, 'lockedUntil' => $lockedUntil], $keptFor);

        if ($lockedUntil > 0) {
            Log::warning('login.lockout', ['email' => 'email:'.EmailFingerprint::of($email), 'fails' => $fails]);
        }

        return new LockoutState($fails, $lockedUntil);
    }

    private function lockSeconds(int $fails): int
    {
        $doublings = min($fails - self::FIRST_LOCKED_FAIL, 10);

        return min(self::MAX_LOCK_SECONDS, self::FIRST_LOCK_SECONDS * 2 ** $doublings);
    }

    private function cacheKey(string $identity): string
    {
        return 'login:account:'.$identity;
    }
}
