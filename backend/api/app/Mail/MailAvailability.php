<?php

namespace App\Mail;

final class MailAvailability
{
    public function isAvailable(): bool
    {
        if (! config()->boolean('taller.mail.required')) {
            return true;
        }

        return $this->delivers(config()->string('mail.default'));
    }

    /** A mailer that is not configured, or a composite one that can end in the log, does not deliver. */
    private function delivers(string $mailer): bool
    {
        $transport = config("mail.mailers.{$mailer}.transport");
        if ($transport === 'failover' || $transport === 'roundrobin') {
            $members = collect(config()->array("mail.mailers.{$mailer}.mailers"));

            return $members->isNotEmpty() && $members->every(fn (mixed $member) => is_string($member) && $this->delivers($member));
        }

        return is_string($transport) && ! in_array($transport, ['log', 'array'], true);
    }
}
