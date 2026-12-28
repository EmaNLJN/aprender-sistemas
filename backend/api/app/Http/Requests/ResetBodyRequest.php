<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ChecksIntegers;
use App\Progress\Reset\ResetRequest;
use Illuminate\Foundation\Http\FormRequest;

final class ResetBodyRequest extends FormRequest
{
    use ChecksIntegers;

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'format' => ['bail', 'required', $this->mustBeInteger(...)],
            'epoch' => ['bail', 'required', $this->mustBePositiveInteger(...)],
        ];
    }

    public function toResetRequest(): ResetRequest
    {
        return new ResetRequest(epoch: $this->integer('epoch'), format: $this->integer('format'));
    }
}
