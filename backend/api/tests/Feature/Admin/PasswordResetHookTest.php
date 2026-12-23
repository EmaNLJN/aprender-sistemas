<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Queue;
use Illuminate\Testing\TestResponse;
use Tests\Support\Browser;
use Tests\Support\MailWorld;

function adminRequestReset(Browser $browser, int $id): TestResponse
{
    return $browser->post("/api/admin/users/$id/password-reset");
}

beforeEach(function () {
    $this->admin = User::factory()->admin()->create();
    $this->browser = Browser::for($this)->useDatabaseDrivers()->signIn($this->admin);
    $this->confirmed = function () {
        $this->browser->post('/api/auth/confirm-password', ['password' => 'password'])->assertCreated();

        return $this->browser;
    };
});

it('answers 423 without the reconfirmed password, even for an id that does not exist', function () {
    adminRequestReset($this->browser, User::factory()->create()->id)->assertStatus(423);
    adminRequestReset($this->browser, 999999)->assertStatus(423);
});

it('answers 404 for an id that does not exist once the password is confirmed', function () {
    adminRequestReset(($this->confirmed)(), 999999)->assertStatus(404)->assertJsonPath('code', 'not_found');
});

it('answers 422 with errors.user for an admin target', function () {
    $target = User::factory()->admin()->create();

    adminRequestReset(($this->confirmed)(), $target->id)->assertStatus(422)->assertJsonValidationErrorFor('user', 'errors');
});

it('answers 422, and not 503, for a disabled account or one being deleted', function (string $state) {
    $target = User::factory()->$state()->create();

    adminRequestReset(($this->confirmed)(), $target->id)->assertStatus(422)->assertJsonPath('code', 'validation_failed');
})->with(['disabled', 'deleting']);

it('answers 503 mail_unavailable with Retry-After to an active student in link-only mode', function () {
    $student = User::factory()->create();

    adminRequestReset(($this->confirmed)(), $student->id)
        ->assertStatus(503)
        ->assertHeader('Retry-After', '3600')
        ->assertJsonPath('code', 'mail_unavailable');
});

it('issues no token and queues nothing when it answers 503', function () {
    Queue::fake();
    $student = User::factory()->create();
    $tokensBefore = DB::table('password_reset_tokens')->count();

    adminRequestReset(($this->confirmed)(), $student->id)->assertStatus(503);

    expect(DB::table('password_reset_tokens')->count())->toBe($tokensBefore);
    Queue::assertNothingPushed();
});

it('logs the refusal with the target and a reason, and no email', function () {
    Log::spy();
    $student = User::factory()->create();

    adminRequestReset(($this->confirmed)(), $student->id)->assertStatus(503);

    Log::shouldHaveReceived('info')->withArgs(fn (string $message, array $context = []) => $message === 'admin.password_reset_refused'
        && $context['target_id'] === $student->id
        && $context['reason'] === 'mail_unavailable')->once();
    Log::shouldNotHaveReceived('info', fn (string $message, array $context = []) => str_contains(json_encode($context), $student->email));
});

it('mails the student a reset link that works and returns neither a body nor the url', function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    config(['app.url' => 'https://taller.example']);
    $student = User::factory()->create(['email' => 'ana@x.com']);

    $response = adminRequestReset(($this->confirmed)(), $student->id);

    $response->assertStatus(202);
    expect($response->getContent())->toBe('')
        ->and(DB::table('mail_jobs')->count())->toBe(1);
    MailWorld::runWorker();
    $text = MailWorld::sent()[0]->getOriginalMessage()->getTextBody();
    preg_match('/#restablecer=([^&]+)&email=ana%40x\.com/', $text, $match);
    $this->browser->post('/api/auth/reset-password', [
        'token' => $match[1],
        'email' => 'ana@x.com',
        'password' => 'x7Kp2mQ9vL4tZ8w',
        'password_confirmation' => 'x7Kp2mQ9vL4tZ8w',
    ])->assertOk();
});

it('answers 429 with Retry-After to a second request within the broker throttle', function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    $student = User::factory()->create();
    adminRequestReset(($this->confirmed)(), $student->id)->assertStatus(202);

    $response = adminRequestReset($this->browser, $student->id)->assertStatus(429)->assertJsonPath('code', 'too_many_requests');

    expect((int) $response->headers->get('Retry-After'))->toBeGreaterThanOrEqual(1)->toBeLessThanOrEqual(60)
        ->and(DB::table('mail_jobs')->count())->toBe(1);
});

it('counts the link issued from the console against the same throttle', function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    $student = User::factory()->create(['email' => 'ana@x.com']);
    $this->artisan('taller:password-reset-link', ['email' => 'ana@x.com'])->assertSuccessful();

    adminRequestReset(($this->confirmed)(), $student->id)->assertStatus(429);

    expect(DB::table('mail_jobs')->count())->toBe(0);
});
