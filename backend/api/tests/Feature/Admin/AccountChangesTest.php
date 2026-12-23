<?php

use App\Admin\AccountBeingDeleted;
use App\Admin\AccountChanges;
use App\Admin\LastAdmin;
use App\Admin\RestrictsItself;
use App\Auth\AccountStatus;
use App\Auth\Events\AccountRestricted;
use App\Auth\Events\AccountRestriction;
use App\Auth\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Tests\Support\MailWorld;

function adminAccountChanges(): AccountChanges
{
    return app(AccountChanges::class);
}

function adminInvitationCreatedBy(User $admin, string $email): void
{
    DB::table('invitations')->insert([
        'email' => $email,
        'role' => 'student',
        'delivery' => 'link',
        'token_hash' => hash('sha256', $email),
        'invited_by' => $admin->id,
        'expires_at' => now()->addDay(),
        'created_at' => now(),
        'updated_at' => now(),
    ]);
}

function adminRecoveryTokenOf(User $user): void
{
    DB::table('password_reset_tokens')->insert(['email' => $user->email, 'token' => 'hashed', 'created_at' => now()]);
}

function adminSessionRowOf(User $user, string $id): void
{
    DB::table('sessions')->insert(['id' => $id, 'user_id' => $user->id, 'payload' => '', 'last_activity' => now()->getTimestamp()]);
}

function adminWritingStatements(): int
{
    return collect(DB::getQueryLog())
        ->filter(fn (array $entry) => preg_match('/^\s*(update|insert|delete)\b/i', $entry['query']) === 1)
        ->count();
}

beforeEach(function () {
    $this->actor = User::factory()->admin()->create();
});

it('disables another admin, drops the recovery token and the invitations they created, and announces it', function () {
    Event::fake([AccountRestricted::class]);
    $other = User::factory()->admin()->create();
    adminInvitationCreatedBy($other, 'one@x.com');
    adminInvitationCreatedBy($other, 'two@x.com');
    adminInvitationCreatedBy($this->actor, 'kept@x.com');
    adminRecoveryTokenOf($other);

    $changed = adminAccountChanges()->change($this->actor, $other->id, null, AccountStatus::Disabled);

    expect($changed->status)->toBe(AccountStatus::Disabled)
        ->and($other->fresh()->status)->toBe(AccountStatus::Disabled)
        ->and(DB::table('password_reset_tokens')->where('email', $other->email)->count())->toBe(0)
        ->and(DB::table('invitations')->where('invited_by', $other->id)->count())->toBe(0)
        ->and(DB::table('invitations')->where('invited_by', $this->actor->id)->count())->toBe(1);
    Event::assertDispatched(AccountRestricted::class, fn (AccountRestricted $event) => $event->userId === $other->id && $event->reason === AccountRestriction::Disabled);
    Event::assertDispatchedTimes(AccountRestricted::class, 1);
});

it('refuses with LastAdmin when the actor is a disabled admin and the target is the only active admin', function () {
    Event::fake([AccountRestricted::class]);
    $actor = User::factory()->admin()->disabled()->create();
    $target = $this->actor;

    expect(fn () => adminAccountChanges()->change($actor, $target->id, null, AccountStatus::Disabled))->toThrow(LastAdmin::class);

    expect($target->fresh()->status)->toBe(AccountStatus::Active);
    Event::assertNotDispatched(AccountRestricted::class);
});

it('refuses with RestrictsItself without a single query when the only admin disables themselves', function () {
    Event::fake([AccountRestricted::class]);
    DB::enableQueryLog();

    expect(fn () => adminAccountChanges()->change($this->actor, $this->actor->id, null, AccountStatus::Disabled))->toThrow(RestrictsItself::class);

    expect(DB::getQueryLog())->toBe([]);
});

it('refuses with RestrictsItself when the only admin demotes themselves', function () {
    Event::fake([AccountRestricted::class]);
    expect(fn () => adminAccountChanges()->change($this->actor, $this->actor->id, Role::Student, null))->toThrow(RestrictsItself::class);

    expect($this->actor->fresh()->role)->toBe(Role::Admin);
});

it('refuses with RestrictsItself when an admin demotes themselves even if another admin exists', function () {
    Event::fake([AccountRestricted::class]);
    User::factory()->admin()->create();

    expect(fn () => adminAccountChanges()->change($this->actor, $this->actor->id, Role::Student, AccountStatus::Active))->toThrow(RestrictsItself::class);
});

it('demotes another admin, drops the invitations they created, keeps their recovery token and announces Demoted only', function () {
    Event::fake([AccountRestricted::class]);
    $other = User::factory()->admin()->create();
    adminInvitationCreatedBy($other, 'one@x.com');
    adminRecoveryTokenOf($other);

    $changed = adminAccountChanges()->change($this->actor, $other->id, Role::Student, null);

    expect($changed->role)->toBe(Role::Student)
        ->and($other->fresh()->role)->toBe(Role::Student)
        ->and(DB::table('invitations')->where('invited_by', $other->id)->count())->toBe(0)
        ->and(DB::table('password_reset_tokens')->where('email', $other->email)->count())->toBe(1);
    Event::assertDispatched(AccountRestricted::class, fn (AccountRestricted $event) => $event->userId === $other->id && $event->reason === AccountRestriction::Demoted);
    Event::assertDispatchedTimes(AccountRestricted::class, 1);
});

it('announces both restrictions when the change disables and demotes at once', function () {
    Event::fake([AccountRestricted::class]);
    $other = User::factory()->admin()->create();

    adminAccountChanges()->change($this->actor, $other->id, Role::Student, AccountStatus::Disabled);

    Event::assertDispatched(AccountRestricted::class, fn (AccountRestricted $event) => $event->reason === AccountRestriction::Disabled);
    Event::assertDispatched(AccountRestricted::class, fn (AccountRestricted $event) => $event->reason === AccountRestriction::Demoted);
});

it('promotes a student, rotates their remember token and announces nothing', function () {
    Event::fake([AccountRestricted::class]);
    $student = User::factory()->create();
    $tokenBefore = $student->remember_token;

    $changed = adminAccountChanges()->change($this->actor, $student->id, Role::Admin, null);

    expect($changed->role)->toBe(Role::Admin)
        ->and($student->fresh()->role)->toBe(Role::Admin)
        ->and($student->fresh()->remember_token)->not->toBe($tokenBefore);
    Event::assertNotDispatched(AccountRestricted::class);
});

it('re-enables a disabled account without announcing or deleting anything', function () {
    Event::fake([AccountRestricted::class]);
    $student = User::factory()->disabled()->create();
    adminRecoveryTokenOf($student);

    $changed = adminAccountChanges()->change($this->actor, $student->id, null, AccountStatus::Active);

    expect($changed->status)->toBe(AccountStatus::Active)
        ->and($student->fresh()->status)->toBe(AccountStatus::Active)
        ->and(DB::table('password_reset_tokens')->where('email', $student->email)->count())->toBe(1);
    Event::assertNotDispatched(AccountRestricted::class);
});

it('keeps the session rows of a disabled account', function () {
    Event::fake([AccountRestricted::class]);
    $student = User::factory()->create();
    adminSessionRowOf($student, 'first');
    adminSessionRowOf($student, 'second');

    adminAccountChanges()->change($this->actor, $student->id, null, AccountStatus::Disabled);

    expect(DB::table('sessions')->where('user_id', $student->id)->count())->toBe(2);
});

it('refuses with AccountBeingDeleted when the target is being deleted', function () {
    Event::fake([AccountRestricted::class]);
    $student = User::factory()->deleting()->create();

    expect(fn () => adminAccountChanges()->change($this->actor, $student->id, null, AccountStatus::Disabled))->toThrow(AccountBeingDeleted::class);

    expect($student->fresh()->status)->toBe(AccountStatus::Deleting);
});

it('returns the target with zero writes and no event when nothing changes', function () {
    Event::fake([AccountRestricted::class]);
    $student = User::factory()->create();
    DB::enableQueryLog();

    $changed = adminAccountChanges()->change($this->actor, $student->id, Role::Student, AccountStatus::Active);

    expect($changed->is($student))->toBeTrue()
        ->and(adminWritingStatements())->toBe(0);
    Event::assertNotDispatched(AccountRestricted::class);
});

it('throws ModelNotFoundException for a target that does not exist', function () {
    Event::fake([AccountRestricted::class]);
    expect(fn () => adminAccountChanges()->change($this->actor, 999999, null, AccountStatus::Disabled))->toThrow(ModelNotFoundException::class);
});

it('announces outside the transaction of the change', function () {
    $levelsSeen = [];
    Event::listen(AccountRestricted::class, function (AccountRestricted $event) use (&$levelsSeen) {
        $levelsSeen[] = [$event->userId, $event->reason, DB::transactionLevel()];
    });
    $other = User::factory()->admin()->create();
    $levelBefore = DB::transactionLevel();

    adminAccountChanges()->change($this->actor, $other->id, null, AccountStatus::Disabled);

    expect($levelsSeen)->toBe([[$other->id, AccountRestriction::Disabled, $levelBefore]]);
});

/** @return list<string> the subjects of the mails that wait in the queue, once sent */
function mailsSentByTheWorker(): array
{
    foreach (range(1, DB::table('mail_jobs')->count()) as $ignored) {
        MailWorld::runWorker();
    }

    return array_map(fn ($sent) => (string) $sent->getOriginalMessage()->getSubject(), MailWorld::sent());
}

it('tells a promoted student that they now administer the workshop', function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    $admin = User::factory()->admin()->create();
    $student = User::factory()->create(['email' => 'ana@x.com']);

    adminAccountChanges()->change($admin, $student->id, Role::Admin, null);

    expect(DB::table('mail_jobs')->count())->toBe(1)
        ->and(mailsSentByTheWorker())->toBe(['Ahora administrás el Taller Rust y Go'])
        ->and(MailWorld::sent()[0]->getOriginalMessage()->getTo()[0]->getAddress())->toBe('ana@x.com');
});

it('sends no notice for any other change', function (string $factoryState, ?Role $role, ?AccountStatus $status) {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    $admin = User::factory()->admin()->create();
    $target = $factoryState === 'student' ? User::factory()->create() : User::factory()->$factoryState()->create();

    adminAccountChanges()->change($admin, $target->id, $role, $status);

    expect(DB::table('mail_jobs')->count())->toBe(0);
})->with([
    'demote' => ['admin', Role::Student, null],
    'disable' => ['student', null, AccountStatus::Disabled],
    'enable' => ['disabled', null, AccountStatus::Active],
    'no change' => ['student', Role::Student, null],
]);

it('sends nothing when the last admin guard refuses or there is no mail', function () {
    MailWorld::onDatabaseQueue();
    $admin = User::factory()->admin()->create();
    $student = User::factory()->create();
    adminAccountChanges()->change($admin, $student->id, Role::Admin, null);
    expect(DB::table('mail_jobs')->count())->toBe(0);

    MailWorld::available();
    DB::table('users')->where('id', $student->id)->delete();

    expect(fn () => adminAccountChanges()->change(User::factory()->create(), $admin->id, Role::Student, null))
        ->toThrow(LastAdmin::class)
        ->and(DB::table('mail_jobs')->count())->toBe(0);
});
