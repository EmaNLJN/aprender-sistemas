<?php

use App\Jobs\PurgeUserData;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;

beforeEach(fn () => Queue::fake());

function accountCreatedDaysAgo(int $days, array $attributes = []): User
{
    return User::factory()->create(['email_verified_at' => null, 'created_at' => now()->subDays($days), ...$attributes]);
}

it('asks to delete only the accounts nobody verified in seven days', function () {
    $old = accountCreatedDaysAgo(8);
    $recent = accountCreatedDaysAgo(6);
    $verified = accountCreatedDaysAgo(30, ['email_verified_at' => now()]);
    $alreadyDeleting = accountCreatedDaysAgo(8, ['status' => 'deleting']);
    $disabled = accountCreatedDaysAgo(8, ['status' => 'disabled']);

    $exit = Artisan::call('taller:prune-unverified');

    expect($exit)->toBe(0)
        ->and(Artisan::output())->toContain('2 cuentas sin verificar pedidas para borrar.')
        ->and(DB::table('users')->where('status', 'deleting')->orderBy('id')->pluck('id')->all())->toBe([$old->id, $alreadyDeleting->id, $disabled->id])
        ->and(DB::table('users')->whereIn('id', [$recent->id, $verified->id])->where('status', 'active')->count())->toBe(2);
    Queue::assertPushed(PurgeUserData::class, 2);
    Queue::assertNotPushed(PurgeUserData::class, fn (PurgeUserData $job) => $job->notice !== null);

    Artisan::call('taller:prune-unverified');
    expect(Artisan::output())->toContain('0 cuentas sin verificar pedidas para borrar.');
});

it('says it in singular for one account', function () {
    accountCreatedDaysAgo(8);

    Artisan::call('taller:prune-unverified');

    expect(Artisan::output())->toContain('1 cuenta sin verificar pedida para borrar.');
});

it('skips the last admin and goes on with the rest', function () {
    $lastAdmin = accountCreatedDaysAgo(8, ['role' => 'admin']);
    $student = accountCreatedDaysAgo(8);

    expect(Artisan::call('taller:prune-unverified'))->toBe(0)
        ->and(DB::table('users')->where('id', $lastAdmin->id)->value('status'))->toBe('active')
        ->and(DB::table('users')->where('id', $student->id)->value('status'))->toBe('deleting');
});

/** Runs $change once, just before the prune takes its first row lock. */
function beforeTheFirstLock(Closure $change): void
{
    $done = false;
    DB::connection()->beforeExecuting(function (string $sql) use (&$done, $change) {
        if (! $done && str_contains($sql, 'for update')) {
            $done = true;
            $change();
        }
    });
}

it('leaves an account that was verified while the prune was running', function () {
    $account = accountCreatedDaysAgo(8);
    beforeTheFirstLock(fn () => DB::update('update users set email_verified_at = now(3) where id = ?', [$account->id]));

    Artisan::call('taller:prune-unverified');

    expect(Artisan::output())->toContain('0 cuentas sin verificar pedidas para borrar.')
        ->and(DB::table('users')->where('id', $account->id)->value('status'))->toBe('active');
});

it('goes on with the rest when an account vanishes while the prune is running', function () {
    $first = accountCreatedDaysAgo(8);
    $second = accountCreatedDaysAgo(8);
    beforeTheFirstLock(fn () => DB::delete('delete from users where id = ?', [$first->id]));

    expect(Artisan::call('taller:prune-unverified'))->toBe(0)
        ->and(DB::table('users')->where('id', $second->id)->value('status'))->toBe('deleting');
});
