<?php

namespace App\Mail;

use Illuminate\Queue\Events\WorkerStarting;

final class WarnLocalAppUrl
{
    private const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '0.0.0.0'];

    public function handle(WorkerStarting $event): void
    {
        if ($event->connectionName !== 'mail') {
            return;
        }
        $host = trim((string) parse_url(config()->string('app.url'), PHP_URL_HOST), '[]');
        if (in_array($host, self::LOCAL_HOSTS, true) || str_ends_with($host, '.localhost')) {
            MailLog::appUrlLocal($host);
        }
    }
}
