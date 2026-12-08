<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // Firebase Cloud Messaging, for pushes to the native app (App\Support\NativePush).
    // Unset = no native push, nothing else changes. See .claude/skills/campbuddy-docs/mobile/SETUP.md.
    'fcm' => [
        'credentials_path' => env('FCM_CREDENTIALS_PATH'),
        'project_id' => env('FCM_PROJECT_ID'),
    ],

    'vapid' => [
        'public_key' => env('VAPID_PUBLIC_KEY'),
        'private_key' => env('VAPID_PRIVATE_KEY'),
        'subject' => env('VAPID_SUBJECT'),
    ],

    // Optional. With both set, the admin "Purge cache & refresh data" button also
    // purges Cloudflare's edge cache. The token needs only the "Cache Purge"
    // permission (Zone → Cache Purge → Purge) on this one zone.
    'cloudflare' => [
        'zone_id' => env('CLOUDFLARE_ZONE_ID'),
        'api_token' => env('CLOUDFLARE_API_TOKEN'),
    ],

    // Optional, owner-controlled Cloudflare Worker relay for WordCamp.org and
    // events.wordpress.org requests from hosts whose outbound connection to the
    // shared WordCamp IP is refused (app/Support/WordCampRelay.php).
    'wordcamp_relay' => [
        'url' => env('WORDCAMP_RELAY_URL'),
        'token' => env('WORDCAMP_RELAY_TOKEN'),
    ],

    // GA4 for the attendee app (partials/analytics.blade.php). Unset = no
    // tag, no requests to Google — so local/staging stay out of the
    // production property unless they're deliberately given the ID.
    'google_analytics' => [
        'measurement_id' => env('GA_MEASUREMENT_ID'),
    ],

    // Search engines. Verification codes come from Google Search Console /
    // Bing Webmaster Tools ("HTML tag" method — just the content="…" value).
    // IndexNow tells Bing, Yandex, Seznam and Naver about new and changed
    // pages right away; the key defaults to one derived from APP_KEY.
    'search' => [
        'google_verification' => env('GOOGLE_SITE_VERIFICATION'),
        'bing_verification' => env('BING_SITE_VERIFICATION'),
    ],

    'indexnow' => [
        'key' => env('INDEXNOW_KEY'),
        'endpoint' => env('INDEXNOW_ENDPOINT', 'https://api.indexnow.org/indexnow'),
    ],

];
