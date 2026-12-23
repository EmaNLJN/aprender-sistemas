<?php

use App\Admin\AdminMailQuota;
use Tests\Support\Browser;

beforeEach(function () {
    Browser::for($this)->useDatabaseDrivers();
    $this->quota = app(AdminMailQuota::class);
});

function reserveAll(AdminMailQuota $quota, int $adminId, int $times): void
{
    foreach (range(1, $times) as $ignored) {
        expect($quota->reserve($adminId))->toBeTrue();
    }
}

it('gives each admin 300 mails and refuses the next one', function () {
    reserveAll($this->quota, 7, 300);

    expect($this->quota->reserve(7))->toBeFalse()
        ->and($this->quota->reserve(8))->toBeTrue();
});

it('gives back a released mail and takes nothing on a refusal', function () {
    reserveAll($this->quota, 7, 300);
    expect($this->quota->reserve(7))->toBeFalse();

    $this->quota->release(7);

    expect($this->quota->reserve(7))->toBeTrue()
        ->and($this->quota->reserve(7))->toBeFalse();
});

it('starts again a day later and says how long is left', function () {
    reserveAll($this->quota, 7, 300);

    expect($this->quota->availableIn(7))->toBeGreaterThanOrEqual(86300)->toBeLessThanOrEqual(86400);
    $this->travel(86401)->seconds();
    expect($this->quota->reserve(7))->toBeTrue();
});
