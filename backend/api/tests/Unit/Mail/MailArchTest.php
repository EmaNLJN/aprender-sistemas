<?php

use Illuminate\Auth\Events\Registered;
use Illuminate\Contracts\Mail\Mailer;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;

arch('only SendMail may reach the mail facades or the registration event')
    ->expect('App')
    ->not->toUse([Mail::class, Notification::class, Registered::class])
    ->ignoring('App\Jobs\SendMail');

arch('only SendMail and its message know the mailer')
    ->expect('App')
    ->not->toUse(Mailer::class)
    ->ignoring(['App\Jobs\SendMail', 'App\Mail\PlainTextMessage']);

it('never sends through a notifiable model', function () {
    $offenders = [];
    $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(dirname(__DIR__, 3).'/app'));
    foreach ($files as $file) {
        if ($file->getExtension() !== 'php') {
            continue;
        }
        $source = (string) file_get_contents($file->getPathname());
        if (str_contains($source, '->notify(') || str_contains($source, 'sendEmailVerificationNotification(')) {
            $offenders[] = $file->getFilename();
        }
    }

    expect($offenders)->toBe([]);
});
