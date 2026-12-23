<?php

use Illuminate\Queue\Events\WorkerStarting;
use Illuminate\Queue\WorkerOptions;
use Tests\Support\MailWorld;

beforeEach(fn () => $this->handler = MailWorld::captureLogs());

function startWorker(string $connection, string $appUrl): void
{
    config(['app.url' => $appUrl]);
    event(new WorkerStarting($connection, $connection, new WorkerOptions));
}

it('warns once when the mail worker starts with a local APP_URL', function (string $appUrl, string $host) {
    startWorker('mail', $appUrl);

    $warnings = MailWorld::recordsNamed($this->handler, 'mail.app_url_local');
    expect($warnings)->toHaveCount(1)
        ->and($warnings[0]->context['host'])->toBe($host);
})->with([
    ['http://localhost:8080', 'localhost'],
    ['http://127.0.0.1', '127.0.0.1'],
    ['http://[::1]:8080', '::1'],
    ['http://0.0.0.0', '0.0.0.0'],
    ['http://taller.localhost', 'taller.localhost'],
]);

it('stays silent for a public APP_URL', function () {
    startWorker('mail', 'https://taller.example');

    expect(MailWorld::recordsNamed($this->handler, 'mail.app_url_local'))->toBe([]);
});

it('stays silent for the workers that send no mail', function (string $connection) {
    startWorker($connection, 'http://localhost:8080');

    expect(MailWorld::recordsNamed($this->handler, 'mail.app_url_local'))->toBe([]);
})->with(['runs', 'database']);
