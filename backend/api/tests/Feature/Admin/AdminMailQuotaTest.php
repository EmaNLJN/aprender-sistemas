<?php

use App\Admin\AdminMailQuota;
use Tests\Feature\Limits\DatabaseDrivers;

beforeEach(function () {
    DatabaseDrivers::useWithFixedClock();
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

    expect($this->quota->availableIn(7))->toBe(86400);
    $this->travel(86401)->seconds();
    expect($this->quota->reserve(7))->toBeTrue();
});

it('keeps the promise of Retry-After when the first reservation of the window was given back', function () {
    config(['taller.mail.admin_daily_limit' => 2]);
    $this->quota->reserve(7);
    $this->quota->release(7);
    $this->travel(10)->hours();
    reserveAll($this->quota, 7, 2);
    expect($this->quota->reserve(7))->toBeFalse();

    $this->travel($this->quota->availableIn(7) + 1)->seconds();

    expect($this->quota->reserve(7))->toBeTrue();
});
