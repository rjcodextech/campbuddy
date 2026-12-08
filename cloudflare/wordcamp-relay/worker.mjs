const MAX_TARGET_LENGTH = 4096;
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const RESPONSE_HEADERS = [
    'accept-ranges',
    'content-type',
    'content-range',
    'link',
    'retry-after',
    'x-wp-total',
    'x-wp-totalpages',
];

function json(message, status) {
    return new Response(JSON.stringify({ error: message }), {
        status,
        headers: {
            'Cache-Control': 'no-store',
            'Content-Type': 'application/json; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
        },
    });
}

function allowedTarget(value) {
    let url;

    try {
        url = new URL(value);
    } catch {
        return null;
    }

    const host = url.hostname.toLowerCase();
    // events.wordpress.org is the list of upcoming WordCamps. Only that exact host,
    // never the rest of wordpress.org. Keep in step with app/Support/WordCampRelay.php.
    const allowedHost = host === 'wordcamp.org'
        || host.endsWith('.wordcamp.org')
        || host === 'events.wordpress.org';

    if (
        url.protocol !== 'https:'
        || !allowedHost
        || (url.port !== '' && url.port !== '443')
        || url.username !== ''
        || url.password !== ''
    ) {
        return null;
    }

    return url;
}

function sameSecret(actual, expected) {
    if (actual.length !== expected.length) {
        return false;
    }

    let difference = 0;
    for (let index = 0; index < actual.length; index++) {
        difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
    }

    return difference === 0;
}

async function boundedBody(response) {
    if (!response.body) {
        return new Uint8Array();
    }

    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;

    while (true) {
        const { done, value } = await reader.read();
        if (done) {
            break;
        }

        size += value.byteLength;
        if (size > MAX_RESPONSE_BYTES) {
            await reader.cancel();
            return null;
        }
        chunks.push(value);
    }

    const body = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
        body.set(chunk, offset);
        offset += chunk.byteLength;
    }

    return body;
}

async function fetchTarget(target, method, request) {
    for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
        const response = await fetch(target, {
            method,
            headers: {
                Accept: request.headers.get('Accept') || '*/*',
                'User-Agent': 'CampBuddy/1.0 (+https://campbuddy.club)',
                ...(request.headers.has('Range') ? { Range: request.headers.get('Range') } : {}),
            },
            redirect: 'manual',
            cf: { cacheTtl: 0, cacheEverything: false },
        });

        if (!REDIRECT_STATUSES.has(response.status)) {
            return response;
        }

        const location = response.headers.get('Location');
        const next = location ? allowedTarget(new URL(location, target).toString()) : null;
        if (!next || redirect === MAX_REDIRECTS) {
            return json('WordCamp upstream redirect is not allowed.', 502);
        }
        target = next;
    }

    return json('Too many WordCamp upstream redirects.', 502);
}

export default {
    async fetch(request, env) {
        if (new URL(request.url).pathname !== '/wordcamp') {
            return json('Not found.', 404);
        }

        if (request.method !== 'GET' && request.method !== 'HEAD') {
            return json('Only GET and HEAD are supported.', 405);
        }

        const expected = env.WORDCAMP_RELAY_TOKEN;
        const authorization = request.headers.get('Authorization') || '';
        if (typeof expected !== 'string' || expected.length < 32 || !sameSecret(authorization, `Bearer ${expected}`)) {
            return json('Unauthorized.', 401);
        }

        const incoming = new URL(request.url);
        const targetParam = incoming.searchParams.get('target');
        if (!targetParam || targetParam.length > MAX_TARGET_LENGTH) {
            return json('A valid target URL is required.', 400);
        }

        const target = allowedTarget(targetParam);
        if (!target) {
            return json('Only HTTPS WordCamp.org hosts and events.wordpress.org are allowed.', 403);
        }

        for (const [key, value] of incoming.searchParams.entries()) {
            if (key !== 'target') {
                target.searchParams.append(key, value);
            }
        }

        try {
            const upstream = await fetchTarget(target, request.method, request);
            const body = request.method === 'HEAD' ? new Uint8Array() : await boundedBody(upstream);
            if (body === null) {
                return json('WordCamp response exceeded the relay size limit.', 502);
            }

            const headers = new Headers({
                'Cache-Control': 'no-store',
                'X-Content-Type-Options': 'nosniff',
            });
            for (const name of RESPONSE_HEADERS) {
                const value = upstream.headers.get(name);
                if (value !== null) {
                    headers.set(name, value);
                }
            }

            return new Response(body.length === 0 ? null : body, { status: upstream.status, headers });
        } catch {
            return json('WordCamp upstream could not be reached.', 502);
        }
    },
};
