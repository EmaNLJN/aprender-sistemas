<?php

use App\Auth\Invitations;
use App\Auth\IssuedResetLink;
use App\Auth\Role;
use App\Jobs\SendMail;
use App\Mail\OutgoingMail;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Log;
use Tests\Support\MailWorld;

beforeEach(function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    config([
        'app.url' => 'https://taller.example',
        'taller.log_hmac_key' => 'secret',
        'logging.default' => 'stderr',
        'mail.default' => 'log',
        'mail.mailers.log.channel' => 'stderr',
    ]);
});

it('writes the three links with their tokens and the address scrubbed when the log mailer is used', function () {
    // The channel as config/logging.php builds it, with only its destination moved: its processors are what is tested.
    $file = (string) tempnam(sys_get_temp_dir(), 'mail-log-');
    config(['logging.channels.stderr.handler_with.stream' => $file]);
    Log::forgetChannel('stderr');
    $invitation = app(Invitations::class)->issue('ana@x.com', Role::Student, null);
    $resetToken = str_repeat('r', 64);
    $verificationToken = '12.1760000000.'.str_repeat('f', 64);
    $expiresAt = CarbonImmutable::now()->addHour();
    SendMail::dispatch(OutgoingMail::invitation($invitation));
    SendMail::dispatch(OutgoingMail::passwordReset('ana@x.com', 'Ana', new IssuedResetLink("https://taller.example/#restablecer={$resetToken}&email=ana%40x.com", $expiresAt)));
    SendMail::dispatch(OutgoingMail::emailVerification('ana@x.com', "https://taller.example/#verificar={$verificationToken}", $expiresAt));

    MailWorld::runWorker();
    MailWorld::runWorker();
    MailWorld::runWorker();

    $written = (string) file_get_contents($file);
    unlink($file);
    expect($written)->toContain('invitacion=[redactado]')
        ->toContain('restablecer=[redactado]')
        ->toContain('verificar=[redactado]')
        ->toContain('email:')
        ->not->toContain($invitation->token)
        ->not->toContain($resetToken)
        ->not->toContain($verificationToken)
        ->not->toContain('ana%40x.com')
        ->not->toContain('ana@x.com');
});
