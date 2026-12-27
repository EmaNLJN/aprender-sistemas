<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Tests\Support\Browser;
use Tests\Support\ContentFixture;

beforeEach(function () {
    Artisan::call('content:import');
    $this->browser = Browser::for($this)->useDatabaseDrivers();
    $this->browser->signIn(User::factory()->create());
});

afterEach(fn () => ContentFixture::cleanup());

it('serves each Essentials portion with the bytes of the generator', function (string $language) {
    $meta = ContentFixture::fromImage()->meta;

    $response = $this->browser->get("/api/exercises?catalog=essentials&language={$language}");

    $response->assertOk()->assertHeader('ETag', '"'.substr($meta['portions']["essentials.{$language}"], 0, 32).'"');
    expect(hash('sha256', $response->getContent()))->toBe($meta['portions']["essentials.{$language}"]);
})->with(['rust', 'go']);

it('answers 304 to the Essentials portion with its weak validator', function () {
    $meta = ContentFixture::fromImage()->meta;
    $etag = 'W/"'.substr($meta['portions']['essentials.rust'], 0, 32).'"';

    $this->browser->withHeader('If-None-Match', $etag)->get('/api/exercises?catalog=essentials&language=rust')->assertStatus(304);
});

it('rejects Essentials sliced by domain or without a language', function (array $query) {
    $this->browser->get('/api/exercises?'.http_build_query($query))->assertStatus(422)->assertJsonPath('code', 'validation_failed');
})->with([
    'by domain' => [['catalog' => 'essentials', 'domain' => 'pc']],
    'without a language' => [['catalog' => 'essentials']],
]);

it('serves the first Essentials exercise by its ID with the bytes of its contentHash', function () {
    $meta = ContentFixture::fromImage()->meta;

    $response = $this->browser->get('/api/exercises/rust-138');

    $response->assertOk();
    expect(hash('sha256', $response->getContent()))->toBe($meta['exercises']['rust-138']['contentHash']);
});
