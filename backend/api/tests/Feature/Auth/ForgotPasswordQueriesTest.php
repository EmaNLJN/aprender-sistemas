<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Tests\Support\Browser;
use Tests\Support\MailWorld;

beforeEach(function () {
    MailWorld::available();
    config(['queue.default' => 'database']);
    $this->browser = Browser::for($this)->useDatabaseDrivers();
    User::factory()->create(['email' => 'ana@x.com']);
});

/** @return array{queries: list<string>, status: int, body: string, type: string|null} */
function forgottenPasswordRequest(object $test, string $email, string $ip): array
{
    DB::flushQueryLog();
    DB::enableQueryLog();
    $response = $test->browser->fromIp($ip)->post('/api/auth/forgot-password', ['email' => $email]);
    $queries = collect(DB::getQueryLog())->pluck('query')->all();
    DB::disableQueryLog();

    return [
        'queries' => $queries,
        'status' => $response->getStatusCode(),
        'body' => (string) $response->getContent(),
        'type' => $response->headers->get('Content-Type'),
    ];
}

it('does the same work and answers the same whether or not the account exists', function () {
    $withAccount = forgottenPasswordRequest($this, 'ana@x.com', '10.0.3.1');
    $this->browser = Browser::for($this)->useDatabaseDrivers();
    $without = forgottenPasswordRequest($this, 'zoe@x.com', '10.0.3.2');

    expect(count($withAccount['queries']))->toBe(count($without['queries']))
        ->and([...$withAccount['queries'], ...$without['queries']])
        ->each->not->toMatch('/`(users|password_reset_tokens)`/')
        ->and($withAccount['status'])->toBe(202)
        ->and($without['status'])->toBe(202)
        ->and($withAccount['body'])->toBe($without['body'])
        ->and($withAccount['type'])->toBe($without['type'])
        ->and(DB::table('jobs')->count())->toBe(2);
});
