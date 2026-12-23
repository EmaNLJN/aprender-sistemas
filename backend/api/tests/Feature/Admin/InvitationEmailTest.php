<?php

use App\Admin\AdminMailQuota;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Support\Browser;
use Tests\Support\MailWorld;

beforeEach(function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    config(['app.url' => 'https://taller.example']);
    $this->admin = User::factory()->admin()->create();
    $this->browser = Browser::for($this)->useDatabaseDrivers()->signIn($this->admin);
});

/** @param list<string> $emails */
function inviteBatch(object $test, array $emails, string $delivery = 'email'): TestResponse
{
    return $test->browser->post('/api/admin/invitations', ['emails' => $emails, 'role' => 'student', 'delivery' => $delivery])->assertOk();
}

function resendInvitation(object $test, int $id, string $delivery): TestResponse
{
    return $test->browser->post("/api/admin/invitations/{$id}/resend", ['delivery' => $delivery]);
}

function invitationOf(string $email): stdClass
{
    return DB::table('invitations')->where('email', $email)->first();
}

function mailedToken(int $index): string
{
    preg_match('/#invitacion=([A-Za-z0-9_-]{43})/', (string) MailWorld::sent()[$index]->getOriginalMessage()->getTextBody(), $match);

    return $match[1];
}

function reserveMails(object $test, int $times): int
{
    $taken = 0;
    foreach (range(1, $times) as $ignored) {
        $taken += app(AdminMailQuota::class)->reserve($test->admin->id) ? 1 : 0;
    }

    return $taken;
}

it('creates an invitation by email, returns no url and mails a link that works', function () {
    $entry = inviteBatch($this, ['ana@x.com'])->json('data.0');

    expect(array_keys($entry))->toBe(['email', 'result', 'expiresAt'])
        ->and($entry['result'])->toBe('created')
        ->and(invitationOf('ana@x.com')->delivery)->toBe('email')
        ->and(DB::table('mail_jobs')->count())->toBe(1);
    MailWorld::runWorker();
    $this->browser->post('/api/auth/invitations/lookup', ['token' => mailedToken(0)])->assertOk();
    expect(invitationOf('ana@x.com')->sent_at)->not->toBeNull();
});

it('sends nothing and takes no quota for an address with an account or a pending invitation', function () {
    User::factory()->create(['email' => 'ana@x.com']);
    inviteBatch($this, ['vigente@x.com'], 'link');

    $results = inviteBatch($this, ['ana@x.com', 'vigente@x.com'])->json('data.*.result');

    expect($results)->toBe(['user_exists', 'invitation_pending'])
        ->and(DB::table('mail_jobs')->count())->toBe(0)
        ->and(reserveMails($this, 300))->toBe(300);
});

it('marks what does not fit in the daily quota as rate_limited, without creating it', function () {
    User::factory()->create(['email' => 'ana@x.com']);
    reserveMails($this, 298);

    $results = inviteBatch($this, ['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com', 'ana@x.com'])->json('data.*.result');

    expect($results)->toBe(['created', 'created', 'rate_limited', 'rate_limited', 'rate_limited'])
        ->and(DB::table('invitations')->count())->toBe(2)
        ->and(DB::table('mail_jobs')->count())->toBe(2)
        ->and(inviteBatch($this, ['e@x.com'], 'link')->json('data.0.result'))->toBe('created');
});

it('resends by email without a url and retires the previous link', function () {
    $url = inviteBatch($this, ['beto@x.com'], 'link')->json('data.0.url');
    $previousToken = substr($url, strrpos($url, '=') + 1);

    $data = resendInvitation($this, invitationOf('beto@x.com')->id, 'email')->assertOk()->json('data');

    expect($data['delivery'])->toBe('email')
        ->and($data)->not->toHaveKey('url')
        ->and(DB::table('mail_jobs')->count())->toBe(1);
    $this->browser->post('/api/auth/invitations/lookup', ['token' => $previousToken])->assertNotFound();
});

it('answers 429 to a resend by email when the quota is gone and rotates nothing', function () {
    inviteBatch($this, ['beto@x.com'], 'link');
    $hash = invitationOf('beto@x.com')->token_hash;
    reserveMails($this, 300);

    $response = resendInvitation($this, invitationOf('beto@x.com')->id, 'email')->assertStatus(429)->assertJsonPath('code', 'too_many_requests');

    expect((int) $response->headers->get('Retry-After'))->toBeGreaterThan(0)
        ->and(invitationOf('beto@x.com')->token_hash)->toBe($hash)
        ->and(DB::table('mail_jobs')->count())->toBe(0);
});

it('resends an email invitation by link with the url and clean marks', function () {
    inviteBatch($this, ['beto@x.com']);
    MailWorld::runWorker();

    $data = resendInvitation($this, invitationOf('beto@x.com')->id, 'link')->assertOk()->json('data');

    $row = invitationOf('beto@x.com');
    expect($data['url'])->toStartWith('https://taller.example/#invitacion=')
        ->and($row->delivery)->toBe('link')
        ->and($row->sent_at)->toBeNull()
        ->and($row->send_failed_at)->toBeNull();
});

it('resending by email while the first mail waits sends only the new link', function () {
    inviteBatch($this, ['beto@x.com']);
    resendInvitation($this, invitationOf('beto@x.com')->id, 'email')->assertOk();

    MailWorld::runWorker();
    MailWorld::runWorker();

    expect(MailWorld::sent())->toHaveCount(1);
    $this->browser->post('/api/auth/invitations/lookup', ['token' => mailedToken(0)])->assertOk();
    $row = invitationOf('beto@x.com');
    expect($row->sent_at)->not->toBeNull()
        ->and($row->send_failed_at)->toBeNull();
});

it('answers 503 and touches nothing without mail', function () {
    inviteBatch($this, ['beto@x.com'], 'link');
    $hash = invitationOf('beto@x.com')->token_hash;
    config(['taller.mail.required' => true]);

    $this->browser->post('/api/admin/invitations', ['emails' => ['new@x.com'], 'role' => 'student', 'delivery' => 'email'])->assertStatus(503);
    resendInvitation($this, invitationOf('beto@x.com')->id, 'email')->assertStatus(503);

    expect(DB::table('invitations')->count())->toBe(1)
        ->and(invitationOf('beto@x.com')->token_hash)->toBe($hash);
});

it('gives the quota back when the invitation vanishes before the resend locks it', function () {
    inviteBatch($this, ['beto@x.com'], 'link');
    $id = invitationOf('beto@x.com')->id;
    $vanished = false;
    DB::connection()->beforeExecuting(function (string $sql) use (&$vanished, $id) {
        if (! $vanished && str_contains($sql, '`invitations`') && str_contains($sql, 'for update')) {
            $vanished = true;
            DB::delete('delete from invitations where id = ?', [$id]);
        }
    });

    resendInvitation($this, $id, 'email')->assertNotFound();

    expect($vanished)->toBeTrue()->and(reserveMails($this, 300))->toBe(300);
});
