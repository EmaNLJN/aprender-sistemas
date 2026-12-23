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

        try {
            $issued = $links->issue($user);
        } catch (ResetLinkThrottled|AccountNotActive) {
            MailLog::resetSkipped('throttled');

            return;
        }
        $mailbox->queue(OutgoingMail::passwordReset($user->email, $user->name, $issued));
    }
}
