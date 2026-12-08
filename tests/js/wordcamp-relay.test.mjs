import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import relay from '../../cloudflare/wordcamp-relay/worker.mjs';

const originalFetch = globalThis.fetch;
const token = 'a'.repeat(48);

afterEach(() => {
    globalThis.fetch = originalFetch;
});

test('relay requires the configured bearer token', async () => {
    const response = await relay.fetch(new Request('https://relay.test/wordcamp'), {
        WORDCAMP_RELAY_TOKEN: token,
    });

    assert.equal(response.status, 401);
});

test('relay refuses arbitrary target hosts without making an upstream request', async () => {
    let called = false;
    globalThis.fetch = async () => {
        called = true;
        return new Response('unexpected');
    };

    const request = new Request(`https://relay.test/wordcamp?target=${encodeURIComponent('https://example.com/')}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    const response = await relay.fetch(request, { WORDCAMP_RELAY_TOKEN: token });

    assert.equal(response.status, 403);
    assert.equal(called, false);
});

test('relay forwards allowed WordCamp requests without caching or forwarding cookies', async () => {
    let upstreamRequest;
    globalThis.fetch = async (url, options) => {
        upstreamRequest = { url: String(url), options };
        return new Response('[]', {
            status: 200,
            headers: {
                'Content-Type': 'application/json',
                'Set-Cookie': 'private=value',
                'X-WP-TotalPages': '2',
            },
        });
    };

    const target = 'https://delhi.wordcamp.org/2026/wp-json/wp/v2/sessions';
    const request = new Request(
        `https://relay.test/wordcamp?target=${encodeURIComponent(target)}&per_page=10`,
        { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } },
    );
    const response = await relay.fetch(request, { WORDCAMP_RELAY_TOKEN: token });

    assert.equal(upstreamRequest.url, `${target}?per_page=10`);
    assert.equal(upstreamRequest.options.cf.cacheTtl, 0);
    assert.equal(upstreamRequest.options.headers.Accept, 'application/json');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('Set-Cookie'), null);
    assert.equal(response.headers.get('X-WP-TotalPages'), '2');
    assert.equal(await response.text(), '[]');
});

test('relay allows events.wordpress.org, and no other wordpress.org host', async () => {
    const asked = [];
    globalThis.fetch = async (url) => {
        asked.push(String(url));
        return new Response('ok');
    };
    const ask = async (target) => (await relay.fetch(
        new Request(`https://relay.test/wordcamp?target=${encodeURIComponent(target)}`, {
            headers: { Authorization: `Bearer ${token}` },
        }),
        { WORDCAMP_RELAY_TOKEN: token },
    )).status;

    assert.equal(await ask('https://events.wordpress.org/upcoming-events/'), 200);
    for (const target of [
        'https://wordpress.org/',
        'https://profiles.wordpress.org/a/',
        'https://x.events.wordpress.org/',
        'https://events.wordpress.org.example.com/',
        'http://events.wordpress.org/',
    ]) {
        assert.equal(await ask(target), 403, target);
    }
    assert.deepEqual(asked, ['https://events.wordpress.org/upcoming-events/']);
});

test('relay blocks redirects outside WordCamp.org', async () => {
    globalThis.fetch = async () => new Response(null, {
        status: 302,
        headers: { Location: 'https://example.com/redirected' },
    });

    const target = 'https://delhi.wordcamp.org/2026/wp-json/';
    const request = new Request(`https://relay.test/wordcamp?target=${encodeURIComponent(target)}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    const response = await relay.fetch(request, { WORDCAMP_RELAY_TOKEN: token });

    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /redirect is not allowed/);
});
