<?php

namespace App\Http\Requests;

use App\Rules\NotPrivateNetworkUrl;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveSponsorLogoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'website' => ['nullable', 'string', 'max:500', 'url:http,https', new NotPrivateNetworkUrl()],
            'image_url' => ['nullable', 'string', 'max:500', 'url:http,https', new NotPrivateNetworkUrl(), 'required_without:image_file'],
            'image_file' => ['nullable', 'file', 'max:4096', 'mimes:png,jpg,jpeg,webp,gif,avif,ico,svg', 'required_without:image_url'],
            'apply_scope' => ['nullable', 'string', Rule::in(['none', 'missing', 'all'])],
        ];
    }

    public function messages(): array
    {
        return [
            'image_url.required_without' => 'Paste a logo image URL or upload a logo file.',
            'image_file.required_without' => 'Upload a logo file or paste a logo image URL.',
        ];
    }
}
