<?php

namespace App\Auth;

use App\Mail\Mailbox;
use App\Mail\MailKind;
use App\Mail\OutgoingMail;
use App\Models\User;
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
            ($this->mailbox ?? app(Mailbox::class))->queue(OutgoingMail::notice(MailKind::PasswordChanged, $user->email, $user->name));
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

    private function rounds(): int
    {
        return config()->integer('hashing.bcrypt.rounds');
    }
}
