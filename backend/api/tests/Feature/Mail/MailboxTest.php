<?php

use App\Mail\Mailbox;
use App\Mail\MailKind;
use App\Mail\OutgoingMail;
use Illuminate\Support\Facades\DB;
use Tests\Support\MailWorld;

beforeEach(function () {
    MailWorld::onDatabaseQueue();
    $this->handler = MailWorld::captureLogs();
});

function queuePasswordNotice(): bool
{
    return app(Mailbox::class)->queue(OutgoingMail::notice(MailKind::PasswordChanged, 'ana@x.com', 'Ana'));
}

it('queues nothing and logs the skip in link-only mode', function () {
    expect(queuePasswordNotice())->toBeFalse()
        ->and(DB::table('mail_jobs')->count())->toBe(0)
        ->and(MailWorld::recordsNamed($this->handler, 'mail.skipped'))->toHaveCount(1)
        ->and(MailWorld::recordsNamed($this->handler, 'mail.queued'))->toBe([]);
});

it('queues the mail on the mail queue when there is mail', function () {
    MailWorld::available();

    expect(queuePasswordNotice())->toBeTrue()
        ->and(DB::table('mail_jobs')->pluck('queue')->all())->toBe(['mail'])
        ->and(MailWorld::recordsNamed($this->handler, 'mail.queued'))->toHaveCount(1);
});

it('leaves no mail behind when the surrounding transaction rolls back', function () {
    MailWorld::available();

    expect(fn () => DB::transaction(function () {
        queuePasswordNotice();

        throw new RuntimeException('rolled back');
    }))->toThrow(RuntimeException::class)
        ->and(DB::table('mail_jobs')->count())->toBe(0);
});

it('writes the job only after the surrounding transaction commits', function () {
    MailWorld::available();

    $countBeforeCommit = DB::transaction(function () {
        queuePasswordNotice();

        return DB::table('mail_jobs')->count();
    });

    expect($countBeforeCommit)->toBe(0)
        ->and(DB::table('mail_jobs')->count())->toBe(1);
});
