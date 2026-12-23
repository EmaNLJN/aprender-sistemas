<?php

use App\Jobs\SendPasswordResetLink;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\Browser;
use Tests\Support\MailWorld;

beforeEach(function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    config(['app.url' => 'https://taller.example', 'queue.default' => 'database']);
    $this->browser = Browser::for($this)->useDatabaseDrivers();
    User::factory()->create(['email' => 'ana@x.com']);
});

/** Spellings with fullwidth letters, which the collation of users.email treats as the same address. */
function fullwidthSpellings(string $email, int $howMany): array
{
    return array_map(function (int $mask) use ($email) {
        $letters = str_split($email);
        foreach ($letters as $position => $letter) {
            if ((($mask >> $position) & 1) === 1 && ctype_lower($letter)) {
                $letters[$position] = mb_chr(mb_ord($letter) + 0xFEE0);
            }
        }

        return implode('', $letters);
    }, [0, 1, 2, 3, 4, 5, 6, 7]);
}

function workDefaultQueue(): void
{
    Artisan::call('queue:work', ['connection' => 'database', '--queue' => 'default', '--once' => true, '--stop-when-empty' => true]);
}

it('mails one account three recoveries an hour however its address is spelled, and answers the same', function () {
    $answers = [];
    foreach (fullwidthSpellings('ana@x.com', 8) as $spelling) {
        $response = $this->browser->post('/api/auth/forgot-password', ['email' => $spelling]);
        $answers[$response->getStatusCode().' '.$response->getContent()] = true;
        workDefaultQueue();
        $this->travel(61)->seconds();
    }

    expect(array_keys($answers))->toHaveCount(1)
        ->and(DB::table('mail_jobs')->count())->toBe(3);
});

it('does not spend the hourly three on a request that the broker refuses', function () {
    foreach (range(1, 5) as $ignored) {
        SendPasswordResetLink::dispatchSync('ana@x.com');
    }
    foreach (range(1, 3) as $ignored) {
        $this->travel(61)->seconds();
        SendPasswordResetLink::dispatchSync('ana@x.com');
    }

    expect(DB::table('mail_jobs')->count())->toBe(3);
});
