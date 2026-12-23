<?php

namespace App\Jobs;

use App\Auth\AccountNotActive;
use App\Auth\AccountStatus;
use App\Auth\PasswordResetLinks;
use App\Auth\ResetLinkThrottled;
use App\Auth\Role;
use App\Mail\MailAvailability;
use App\Mail\Mailbox;
use App\Mail\MailLog;
use App\Mail\MailNotSent;
use App\Mail\OutgoingMail;
use App\Models\User;
use App\Support\Quota;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Attributes\Backoff;
use Illuminate\Queue\Attributes\Timeout;
use Illuminate\Queue\Attributes\Tries;
use Throwable;

#[Tries(3)]
#[Backoff(60)]
#[Timeout(30)]
final class SendPasswordResetLink implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public function __construct(public readonly string $email) {}

    public function handle(PasswordResetLinks $links, Mailbox $mailbox, MailAvailability $availability): void
    {
        try {
            $this->prepare($links, $mailbox, $availability);
        } catch (Throwable $error) {
            throw MailNotSent::recoveryNotPrepared($error);
        }
    }

    private function prepare(PasswordResetLinks $links, Mailbox $mailbox, MailAvailability $availability): void
    {
        if (! $availability->isAvailable()) {
            MailLog::resetSkipped('link_only');

            return;
        }
        $user = User::where('email', $this->email)->first();
        if ($user === null) {
            MailLog::resetSkipped('no_account');

            return;
        }
        if ($user->status !== AccountStatus::Active) {
            MailLog::resetSkipped('not_active');

            return;
        }
        if ($user->role === Role::Admin) {
            MailLog::resetSkipped('admin');

            return;
        }

        $this->mailWithinHourlyCap($user, $links, $mailbox);
    }

    /** The request limits by the address as typed; the account is only known here, whatever its spelling. */
    private function mailWithinHourlyCap(User $user, PasswordResetLinks $links, Mailbox $mailbox): void
    {
        $quota = app(Quota::class);
        $key = 'recovery-mail:'.$user->id;
        if (! $quota->take($key, config()->integer('taller.forgot_password.per_hour_email'), 3600)) {
            MailLog::resetSkipped('throttled');

            return;
        }

        try {
            $mailbox->queue(OutgoingMail::passwordReset($user->email, $user->confirmedName(), $links->issue($user)));
        } catch (ResetLinkThrottled|AccountNotActive) {
            $quota->release($key);
            MailLog::resetSkipped('throttled');
        } catch (Throwable $error) {
            $quota->release($key);

            throw $error;
        }
    }
}
