<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class ForgotPasswordRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return ['email' => ['required', 'string', 'email', 'max:254']];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'email.required' => __('recovery.email.required'),
            'email.string' => __('recovery.email.string'),
            'email.email' => __('recovery.email.email'),
            'email.max' => __('recovery.email.max'),
        ];
    }
}
