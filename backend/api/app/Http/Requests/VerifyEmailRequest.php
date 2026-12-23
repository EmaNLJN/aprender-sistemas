<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class VerifyEmailRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return ['token' => ['required', 'string', 'max:200']];
    }

    /**
     * The contract words every unusable token the same way, whatever rule it breaks.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'token.required' => __('registration.verification.invalid'),
            'token.string' => __('registration.verification.invalid'),
            'token.max' => __('registration.verification.invalid'),
        ];
    }
}
