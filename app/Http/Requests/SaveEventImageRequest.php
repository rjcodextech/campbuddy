<?php

namespace App\Http\Requests;

use App\Models\EventImageOverride;
use App\Rules\NotPrivateNetworkUrl;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveEventImageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'entity_type' => ['required', 'string', Rule::in(EventImageOverride::TYPES)],
            'display_name' => ['required', 'string', 'max:255'],
            'image_url' => ['nullable', 'string', 'max:500', 'url:http,https', new NotPrivateNetworkUrl(), 'required_without:image_file'],
            'image_file' => ['nullable', 'file', 'max:4096', 'mimes:png,jpg,jpeg,webp,gif,avif,ico,svg', 'required_without:image_url'],
            'save_to_repository' => ['nullable', 'boolean'],
            'sponsor_website' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'image_url.required_without' => 'Paste an image URL or upload an image file.',
            'image_file.required_without' => 'Upload an image file or paste an image URL.',
        ];
    }
}
