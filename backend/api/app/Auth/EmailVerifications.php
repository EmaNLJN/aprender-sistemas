<?php

namespace App\Auth;

use App\Mail\Mailbox;
use App\Mail\OutgoingMail;
use App\Models\User;
use App\Support\Quota;
use Throwable;

final class EmailVerifications
{
    private const WINDOW_SECONDS = 3600;

    public function __construct(private EmailVerificationLinks $links, private Mailbox $mailbox, private Quota $quota) {}

    /** False when the account already used its mails of the last hour. */
    public function send(User $user): bool
    {
        $key = $this->keyOf($user);
        if (! $this->quota->take($key, config()->integer('taller.registration.verification_per_hour'), self::WINDOW_SECONDS)) {
            return false;
        }

        try {
            $link = $this->links->issue($user);
            $this->mailbox->queue(OutgoingMail::emailVerification($user->email, $link->url, $link->expiresAt));
        } catch (Throwable $error) {
            $this->quota->release($key);

            throw $error;
        }

        return true;
    }

    public function availableIn(User $user): int
    {
        return $this->quota->availableIn($this->keyOf($user));
    }

    private function keyOf(User $user): string
    {
        return 'verification-mail:'.$user->id;
    }
}
