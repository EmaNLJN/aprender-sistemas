<?php

use App\Auth\NetworkKey;

it('groups IPv6 addresses by their /48', function () {
    expect(NetworkKey::wide('2001:db8:abcd:1::1'))->toBe(NetworkKey::wide('2001:db8:abcd:ffff::2'))
        ->and(NetworkKey::wide('2001:db8:abce::1'))->not->toBe(NetworkKey::wide('2001:db8:abcd:1::1'));
});

it('keeps IPv4 addresses, mapped ones included, and names what is not an address', function (string $ip, string $key) {
    expect(NetworkKey::wide($ip))->toBe($key);
})->with([
    ['203.0.113.7', '203.0.113.7'],
    ['::ffff:203.0.113.7', '203.0.113.7'],
    ['not an address', 'unknown'],
]);
