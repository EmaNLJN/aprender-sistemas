<?php

use App\Admin\AdminInvitations;
use App\Auth\Delivery;
use App\Auth\IssuedInvitation;
use App\Auth\Role;
use App\Jobs\SendMail;
use App\Mail\OutgoingMail;
use App\Models\User;
use Illuminate\Database\Connection;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\FailingTransport;
use Tests\Support\MailGrants;
use Tests\Support\MailWorld;
use Tests\Support\RestrictedMysqlUser;

beforeEach(function () {
    $this->root = DB::getDefaultConnection();
    $database = DB::connection()->getDatabaseName();
    $this->user = RestrictedMysqlUser::create(MailGrants::clauses($database), $database);
});

afterEach(function () {
    DB::setDefaultConnection($this->root);
    FailingTransport::reset();
    $this->user->close();
});

function errorOf(Connection $connection, string $statement): ?int
{
    try {
        $connection->statement($statement);
    } catch (QueryException $error) {
        return (int) $error->errorInfo[1];
    }

    return null;
}

/** The mail connection, the failed jobs and the default connection of the process become the restricted user. */
function workAsMailUser(object $test): void
{
    $name = $test->user->connection->getName();
    config([
        "database.connections.{$name}" => $test->user->connection->getConfig(),
        'queue.connections.mail.connection' => $name,
        'queue.failed.database' => $name,
        'cache.default' => 'array',
    ]);
    DB::setDefaultConnection($name);
    foreach (['queue', 'queue.worker', 'queue.failer'] as $resolved) {
        app()->forgetInstance($resolved);
    }
}

function queueEmailInvitation(): IssuedInvitation
{
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    $admin = User::factory()->admin()->create();
    $issued = app(AdminInvitations::class)->invite('ana@x.com', Role::Student, $admin->id, Delivery::Email)->issued;
    SendMail::dispatch(OutgoingMail::invitation($issued));

    return $issued;
}

function workTheMailQueue(): void
{
    Artisan::call('queue:work', ['connection' => 'mail', '--queue' => 'mail', '--once' => true, '--stop-when-empty' => true]);
}

it('may do what the worker needs', function (string $statement) {
    expect(errorOf($this->user->connection, $statement))->toBeNull();
})->with([
    'select mail_jobs' => ['SELECT * FROM mail_jobs LIMIT 0'],
    'insert mail_jobs' => ['INSERT INTO mail_jobs (queue, payload, attempts, available_at, created_at) SELECT queue, payload, attempts, available_at, created_at FROM mail_jobs WHERE 1 = 0'],
    'update mail_jobs' => ['UPDATE mail_jobs SET attempts = attempts WHERE 1 = 0'],
    'delete mail_jobs' => ['DELETE FROM mail_jobs WHERE 1 = 0'],
    'select failed_jobs' => ['SELECT * FROM failed_jobs LIMIT 0'],
    'insert failed_jobs' => ['INSERT INTO failed_jobs (uuid, connection, queue, payload, exception) SELECT uuid, connection, queue, payload, exception FROM failed_jobs WHERE 1 = 0'],
    'update failed_jobs' => ['UPDATE failed_jobs SET queue = queue WHERE 1 = 0'],
    'delete failed_jobs' => ['DELETE FROM failed_jobs WHERE 1 = 0'],
    'read the invitation key' => ['SELECT id, token_hash FROM invitations LIMIT 0'],
    'mark sent' => ["UPDATE invitations SET sent_at = NOW(3) WHERE id = 0 AND token_hash = ''"],
    'mark failed' => ["UPDATE invitations SET send_failed_at = NOW(3) WHERE id = 0 AND token_hash = ''"],
]);

it('may do nothing else', function (string $statement) {
    expect(errorOf($this->user->connection, $statement))->toBeIn([1142, 1143]);
})->with([
    'the invited address' => ['SELECT email FROM invitations'],
    'the whole invitation' => ['SELECT * FROM invitations'],
    'the expiry' => ['UPDATE invitations SET expires_at = NOW(3) WHERE 1 = 0'],
    'the update time' => ['UPDATE invitations SET updated_at = NOW(3) WHERE 1 = 0'],
    'users' => ['SELECT id FROM users'],
    'sessions' => ['SELECT id FROM sessions'],
    'reset tokens' => ['SELECT email FROM password_reset_tokens'],
    'the other queue' => ['INSERT INTO jobs (queue, payload, attempts, available_at, created_at) SELECT queue, payload, attempts, available_at, created_at FROM jobs WHERE 1 = 0'],
    'ddl' => ['CREATE TABLE zz_mail_probe (id INT)'],
    'the mysql users' => ['SELECT user FROM mysql.user'],
]);

it('holds exactly these privileges, and no other on any table, column, schema or server', function () {
    $database = DB::connection()->getDatabaseName();
    $grantee = "'".$this->user->connection->getConfig('username')."'@'%'";
    $held = fn (string $view, string $columns) => collect(DB::select("select concat_ws(' ', {$columns}) as held from information_schema.{$view} where grantee = ? order by held", [$grantee]))->pluck('held')->all();

    expect($held('user_privileges', 'privilege_type'))->toBe(['USAGE'])
        ->and($held('schema_privileges', 'table_schema, privilege_type'))->toBe([])
        ->and($held('table_privileges', 'table_schema, table_name, privilege_type'))->toBe([
            "{$database} failed_jobs DELETE",
            "{$database} failed_jobs INSERT",
            "{$database} failed_jobs SELECT",
            "{$database} failed_jobs UPDATE",
            "{$database} mail_jobs DELETE",
            "{$database} mail_jobs INSERT",
            "{$database} mail_jobs SELECT",
            "{$database} mail_jobs UPDATE",
        ])
        ->and($held('column_privileges', 'table_schema, table_name, column_name, privilege_type'))->toBe([
            "{$database} invitations id SELECT",
            "{$database} invitations send_failed_at UPDATE",
            "{$database} invitations sent_at UPDATE",
            "{$database} invitations token_hash SELECT",
        ]);
});

it('is granted nothing outside the tables phase that the matrix applies', function () {
    preg_match_all("/^GRANT .+ TO 'taller_mail'@'%';$/m", (string) file_get_contents(base_path('tests/Fixtures/db-grants.sql')), $grants);

    expect($grants[0])->toHaveCount(count(MailGrants::clauses('taller')));
});

it('may not grant itself more', function () {
    $database = DB::connection()->getDatabaseName();

    expect(errorOf($this->user->connection, "GRANT SELECT ON `{$database}`.mail_jobs TO CURRENT_USER"))->toBeIn([1044, 1142, 1227, 1410]);
});

it('still sends a queued invitation and marks it', function () {
    $issued = queueEmailInvitation();

    workAsMailUser($this);
    workTheMailQueue();

    $row = DB::connection($this->root)->table('invitations')->where('id', $issued->invitation->id)->first(['sent_at', 'send_failed_at']);
    expect(MailWorld::sent())->toHaveCount(1)
        ->and($row->sent_at)->not->toBeNull()
        ->and($row->send_failed_at)->toBeNull()
        ->and(DB::connection($this->root)->table('mail_jobs')->count())->toBe(0);
});

it('still records a failed send', function () {
    $issued = queueEmailInvitation();
    FailingTransport::install();
    $this->travel(25)->hours();

    workAsMailUser($this);
    workTheMailQueue();

    $row = DB::connection($this->root)->table('invitations')->where('id', $issued->invitation->id)->first(['sent_at', 'send_failed_at']);
    expect(DB::connection($this->root)->table('failed_jobs')->count())->toBe(1)
        ->and($row->send_failed_at)->not->toBeNull()
        ->and($row->sent_at)->toBeNull();
});
