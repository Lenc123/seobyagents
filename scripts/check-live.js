// Public discovery only. No account credentials, tool executions or paid calls.
import { readFileSync } from 'node:fs';
import { inspectToolCatalog } from '../lib/readiness.js';

const base = 'https://seobyagents.com';
const exported = JSON.parse(readFileSync(new URL('../tools.json', import.meta.url), 'utf8'));
async function request(path, body) {
    const response = await fetch(base + path, {
        method: body ? 'POST' : 'GET',
        headers: {
            Accept: 'application/json, text/event-stream',
            'User-Agent': 'seobyagents-readiness/0.1.0',
            ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(15_000),
    });
    return { status: response.status, headers: response.headers, body: await response.json() };
}
function requireValue(condition, message) {
    if (!condition) throw new Error(message);
}
const listing = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} };
const checks = [
    ['Full tool catalog', async () => {
        const r = await request('/mcp', listing);
        requireValue(r.status === 200, `HTTP ${r.status}`);
        const issues = inspectToolCatalog(r.body.result?.tools, exported.tools.map((t) => t.name));
        requireValue(issues.length === 0, issues.join('; '));
        return `${r.body.result.tools.length} tools; titles, schemas and annotations present`;
    }],
    ['OAuth discovery', async () => {
        const r = await request('/.well-known/oauth-authorization-server');
        requireValue(r.status === 200 && r.body.issuer === base, 'Invalid OAuth issuer response');
        for (const key of ['authorization_endpoint', 'token_endpoint', 'registration_endpoint']) {
            requireValue(new URL(r.body[key]).origin === base, `Unexpected ${key}`);
        }
        requireValue(r.body.code_challenge_methods_supported?.includes('S256'), 'PKCE S256 not advertised');
        return 'OAuth endpoints and PKCE S256 advertised';
    }],
    ...['', '/claude', '/chatgpt'].map((suffix) => [`Resource metadata /mcp${suffix}`, async () => {
        const r = await request(`/.well-known/oauth-protected-resource/mcp${suffix}`);
        requireValue(r.status === 200 && r.body.resource === `${base}/mcp${suffix}`, 'Resource mismatch');
        requireValue(r.body.authorization_servers?.includes(base), 'Missing authorization server');
        return 'Resource and authorization server match';
    }]),
    ...['claude', 'chatgpt'].map((surface) => [`${surface} authentication boundary`, async () => {
        const r = await request(`/mcp/${surface}`, listing);
        requireValue(r.status === 401, `Expected HTTP 401, got ${r.status}`);
        requireValue(r.body.error?.code === -32001, 'Expected authentication-required MCP error');
        requireValue(Boolean(r.headers.get('www-authenticate')), 'Missing OAuth challenge');
        return 'Unauthenticated discovery rejected; authenticated flow still requires manual testing';
    }]),
];
const results = await Promise.allSettled(checks.map(async ([name, run]) => `${name}: ${await run()}`));
for (const [i, result] of results.entries()) {
    if (result.status === 'fulfilled') console.log(`PASS ${result.value}`);
    else {
        console.error(`FAIL ${checks[i][0]}: ${result.reason.message}`);
        process.exitCode = 1;
    }
}
