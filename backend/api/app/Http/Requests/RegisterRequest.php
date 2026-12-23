<?php

namespace App\Http\Requests;

use App\Auth\Email;
use App\Auth\PrivacyNotice;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class RegisterRequest extends FormRequest
{
    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:80', 'regex:/\A[^\p{Cc}]+\z/u'],
            'email' => ['required', 'string', 'email', 'max:254'],
            'password' => ['required', 'string'],
            'password_confirmation' => ['required', 'string', 'same:password'],
            'privacyVersion' => ['required', 'string', Rule::in([(new PrivacyNotice)->current()])],
        ];
    }

    protected function prepareForValidation(): void
    {
        $email = $this->input('email');
        if (is_string($email)) {
            $this->merge(['email' => Email::canonical($email)]);
        }
    }
}
