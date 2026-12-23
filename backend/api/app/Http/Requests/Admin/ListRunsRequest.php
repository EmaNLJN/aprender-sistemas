<?php

namespace App\Http\Requests\Admin;

use App\Runs\RunStatus;
use App\Stats\Operations\RunFilters;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class ListRunsRequest extends FormRequest
{
    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'status' => ['nullable', Rule::enum(RunStatus::class)],
            'user' => ['nullable', 'regex:/^[0-9]{1,18}$/'],
            'exercise' => ['nullable', 'regex:/^[a-z0-9-]{1,64}$/'],
            'since' => ['nullable', 'date_format:Y-m-d'],
            'cursor' => ['nullable', 'regex:/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/'],
            'perPage' => ['integer', 'min:1', 'max:100'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'status.*' => __('admin.stats.status'),
            'user.*' => __('admin.stats.user'),
            'exercise.*' => __('admin.stats.exercise'),
            'since.*' => __('admin.stats.since'),
            'cursor.*' => __('admin.stats.cursor'),
            'perPage.*' => __('admin.users.per_page'),
        ];
    }

    public function filters(): RunFilters
    {
        $since = $this->filled('since')
            ? CarbonImmutable::createFromFormat('!Y-m-d', $this->string('since')->toString(), config()->string('stats.timezone'))
            : null;

        return new RunFilters(
            status: $this->filled('status') ? $this->string('status')->toString() : null,
            userId: $this->filled('user') ? $this->integer('user') : null,
            exerciseId: $this->filled('exercise') ? $this->string('exercise')->toString() : null,
            since: $since,
            cursor: $this->filled('cursor') ? $this->string('cursor')->toString() : null,
            perPage: $this->integer('perPage', 50),
        );
    }
}
