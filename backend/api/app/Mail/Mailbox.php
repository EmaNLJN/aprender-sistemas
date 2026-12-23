<?php

namespace App\Mail;

use App\Jobs\SendMail;

final class Mailbox
{
    public function __construct(private MailAvailability $availability) {}

    /** Queues the mail after the surrounding commit, or does nothing in link-only mode. */
    public function queue(OutgoingMail $mail): bool
    {
        if (! $this->availability->isAvailable()) {
            MailLog::skipped($mail->kind);

            return false;
        }
        SendMail::dispatch($mail);
        MailLog::queued($mail);

        return true;
    }
}
