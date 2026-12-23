<?php

use App\Auth\Invitations;
use App\Auth\PasswordResetLinks;
use App\Auth\Role;
use App\Mail\Mailbox;
use App\Mail\OutgoingMail;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Tests\Support\MailWorld;

beforeEach(function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
});

it('keeps every address, name, token and link out of mail_jobs', function () {
    $user = User::factory()->create(['email' => 'beto@x.com', 'name' => 'Beto Pérez']);
    $invitation = app(Invitations::class)->issue('ana@x.com', Role::Student, null);
    $reset = app(PasswordResetLinks::class)->issue($user);
    $mailbox = app(Mailbox::class);
    $mailbox->queue(OutgoingMail::invitation($invitation));
    $mailbox->queue(OutgoingMail::passwordReset($user->email, $user->name, $reset));
    $mailbox->queue(OutgoingMail::emailVerification($user->email, $user->name, 'https://taller.example/#verificar=12.1760000000.abcdef', CarbonImmutable::now()->addHour()));

    $payloads = DB::table('mail_jobs')->pluck('payload')->all();
    preg_match('/#restablecer=([^&]+)/', $reset->url, $resetToken);
    $secrets = ['ana@x.com', 'beto@x.com', 'beto%40x.com', 'Beto', $invitation->token, $resetToken[1], '#invitacion', '#restablecer', '#verificar', '1760000000.abcdef'];

    expect($payloads)->toHaveCount(3);
    foreach ($payloads as $payload) {
        foreach ($secrets as $secret) {
            expect($payload)->not->toContain($secret);
        }
    }
});
