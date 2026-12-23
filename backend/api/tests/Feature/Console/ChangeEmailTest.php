<?php

use App\Auth\Invitations;
use App\Auth\PasswordResetLinks;
use App\Auth\Role;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\Browser;
use Tests\Support\MailWorld;

beforeEach(function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    $this->user = User::factory()->create(['email' => 'ana@x.com', 'name' => 'Ana']);
    $this->browser = Browser::for($this)->useDatabaseDrivers()->signIn($this->user);
});

/** @return array{int, string} */
function changeEmail(string $current, string $new): array
{
    $exit = Artisan::call('taller:change-email', ['actual' => $current, 'nuevo' => $new]);

    return [$exit, trim(Artisan::output())];
}

it('changes the email, closes the sessions and tells both addresses', function () {
    app(PasswordResetLinks::class)->issue($this->user);
    $verifiedAt = $this->user->fresh()->email_verified_at;
    $remember = $this->user->fresh()->remember_token;

    [$exit, $output] = changeEmail('ANA@x.com', 'ana.perez@x.com');

    $changed = $this->user->fresh();
    expect($exit)->toBe(0)
        ->and($output)->toBe('Email cambiado: ana@x.com → ana.perez@x.com. Se cerraron sus sesiones y le avisamos a las dos direcciones.')
        ->and($changed->email)->toBe('ana.perez@x.com')
        ->and($changed->email_verified_at?->toIso8601String())->toBe($verifiedAt?->toIso8601String())
        ->and($changed->remember_token)->not->toBe($remember)
        ->and(DB::table('password_reset_tokens')->where('email', 'ana@x.com')->count())->toBe(0)
        ->and(DB::table('mail_jobs')->count())->toBe(2);
    $this->browser->get('/api/auth/confirmed-password-status')->assertStatus(401);
    MailWorld::runWorker();
    MailWorld::runWorker();
    expect(collect(MailWorld::sent())->map(fn ($sent) => $sent->getOriginalMessage()->getTo()[0]->getAddress())->sort()->values()->all())
        ->toBe(['ana.perez@x.com', 'ana@x.com']);
});

it('refuses and changes nothing', function (string $current, string $new, string $message) {
    User::factory()->create(['email' => 'taken@x.com']);
    app(Invitations::class)->issue('invited@x.com', Role::Student, null);

    [$exit, $output] = changeEmail($current, $new);

    expect($exit)->toBe(1)
        ->and($output)->toBe($message)
        ->and($this->user->fresh()->email)->toBe('ana@x.com')
        ->and(DB::table('sessions')->where('user_id', $this->user->id)->count())->toBe(1)
        ->and(DB::table('mail_jobs')->count())->toBe(0);
})->with([
    'no such account' => ['nobody@x.com', 'new@x.com', 'No hay una cuenta con el email nobody@x.com.'],
    'invalid' => ['ana@x.com', 'nope', 'nope no es un email válido.'],
    'taken' => ['ana@x.com', 'TAKEN@x.com', 'Ya hay una cuenta con el email taken@x.com.'],
    'invited' => ['ana@x.com', 'invited@x.com', 'Hay una invitación para invited@x.com: revocala antes de cambiar el email.'],
    'same' => ['ana@x.com', 'Ana@X.com', 'El email nuevo es igual al actual.'],
]);

it('changes the email without notices when there is no mail', function () {
    config(['taller.mail.required' => true]);

    [$exit, $output] = changeEmail('ana@x.com', 'ana.perez@x.com');

    expect($exit)->toBe(0)
        ->and($output)->toBe('Email cambiado: ana@x.com → ana.perez@x.com. Se cerraron sus sesiones y no se mandaron avisos: el taller no tiene correo.')
        ->and($this->user->fresh()->email)->toBe('ana.perez@x.com')
        ->and(DB::table('mail_jobs')->count())->toBe(0);
});

it('has no other way to change an email', function () {
    $admin = User::factory()->admin()->create();

    $this->browser->send('PATCH', '/api/me', ['name' => 'Ana', 'email' => 'other@x.com']);
    Browser::for($this)->useDatabaseDrivers()->signIn($admin)->send('PATCH', "/api/admin/users/{$this->user->id}", ['role' => 'student', 'email' => 'other@x.com']);

    expect($this->user->fresh()->email)->toBe('ana@x.com');
});
