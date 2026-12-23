<?php

namespace App\Auth;

use App\Mail\Mailbox;
use App\Mail\MailKind;
use App\Mail\OutgoingMail;
use App\Models\User;
use App\Support\Quota;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

final class AccountPasswords
{
    /** @var array<int, string> */
    private static array $dummyHashesByRounds = [];

    public function __construct(private ?Mailbox $mailbox = null) {}

    public function hash(PlainPassword $password): string
    {
        return Hash::make($password->value, ['rounds' => $this->rounds()]);
    }

    public function set(User $user, PlainPassword $password): void
    {
        $user->password = $this->hash($password);
        if ($user->exists) {
            $this->tellHolder($user);
        }
    }

    public function verify(User $user, PlainPassword $password): bool
    {
        return Hash::check($password->value, $user->password);
    }

    public function verifyOrDummy(?User $user, PlainPassword $password): bool
    {
        if ($user === null) {
            Hash::check($password->value, $this->dummyHash());

            return false;
        }

        return $this->verify($user, $password);
    }

    public function dummyHash(): string
    {
        $rounds = $this->rounds();

        return self::$dummyHashesByRounds[$rounds] ??= $this->hash(PlainPassword::of(bin2hex(random_bytes(16))));
    }

    public function signOutOtherDevices(PlainPassword $current): void
    {
        Auth::logoutOtherDevices($current->value);
    }

    /** Only to a confirmed address, and a few an hour: whoever holds the session can change the password at will. */
    private function tellHolder(User $user): void
    {
        if ($user->email_verified_at === null) {
            return;
        }
        if (! app(Quota::class)->take('password-notice:'.$user->id, config()->integer('taller.mail.password_notices_per_hour'), 3600)) {
            return;
        }
        ($this->mailbox ?? app(Mailbox::class))->queue(OutgoingMail::notice(MailKind::PasswordChanged, $user->email, $user->confirmedName()));
    }

    private function rounds(): int
    {
        return config()->integer('hashing.bcrypt.rounds');
    }
}
