import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { DEFAULT_URL, KEY_PATTERN, generateKey, keyPath, main } from '../lib/cli.js';

const KEY = 'sba_live_' + 'x'.repeat(43);

function fakeIo({ whoami, path = '', env = {} } = {}) {
    const home = mkdtempSync(join(tmpdir(), 'sba-home-'));
    const out = [];
    const err = [];
    const runs = [];
    const requests = [];

    return {
        home,
        out,
        err,
        runs,
        requests,
        io: {
            home,
            env: { PATH: path, ...env },
            fetch: async (url, init) => {
                requests.push({ url, init });
                const body = whoami ?? {
                    ok: false,
                    error: { code: 'ACTIVATION_REQUIRED', message: 'This key does not work.' },
                };

                return { status: body.ok ? 200 : 401, json: async () => body };
            },
            run: (command, args) => {
                runs.push({ command, args });

                return { status: 0 };
            },
            out: (line) => out.push(line),
            err: (line) => err.push(line),
        },
    };
}

/** A fake `claude` executable in its own folder, to put on PATH. */
function fakeClaudeOnPath() {
    const dir = mkdtempSync(join(tmpdir(), 'sba-bin-'));
    const file = join(dir, process.platform === 'win32' ? 'claude.CMD' : 'claude');
    writeFileSync(file, '#!/bin/sh\nexit 0\n');
    chmodSync(file, 0o755);

    return { dir, file };
}

test('init --key writes ~/.config/seobyagents/key with mode 0600', async () => {
    const t = fakeIo();

    const code = await main(['init', '--key', KEY], t.io);

    assert.equal(code, 0);
    const file = keyPath(t.home);
    assert.equal(file, join(t.home, '.config', 'seobyagents', 'key'));
    assert.equal(readFileSync(file, 'utf8').trim(), KEY);
    if (process.platform !== 'win32') {
        assert.equal(statSync(file).mode & 0o777, 0o600);
        assert.equal(statSync(join(t.home, '.config', 'seobyagents')).mode & 0o777, 0o700);
    }
});

test('init prints the activation link when whoami returns ACTIVATION_REQUIRED', async () => {
    const t = fakeIo();

    await main(['init', '--key', KEY], t.io);

    assert.ok(t.out.includes(`  ${DEFAULT_URL}/activate#${KEY}`), t.out.join('\n'));
    assert.equal(t.requests[0].url, `${DEFAULT_URL}/api/sba/v1/whoami`);
    assert.equal(t.requests[0].init.headers.Authorization, `Bearer ${KEY}`);
    assert.ok(!t.requests[0].url.includes(KEY), 'the key never goes in a URL');
});

test('init with claude on PATH runs claude mcp add with the Bearer header', async () => {
    const claude = fakeClaudeOnPath();
    const t = fakeIo({ path: claude.dir });

    await main(['init', '--key', KEY], t.io);

    assert.equal(t.runs.length, 1);
    assert.equal(t.runs[0].command, claude.file);
    assert.deepEqual(t.runs[0].args, [
        'mcp',
        'add',
        '--transport',
        'http',
        'seobyagents',
        'https://seobyagents.com/mcp',
        '--header',
        `Authorization: Bearer ${KEY}`,
    ]);
});

test('init without claude prints the Codex and Cursor config and runs nothing', async () => {
    const t = fakeIo({ path: mkdtempSync(join(tmpdir(), 'sba-empty-')) });

    await main(['init', '--key', KEY], t.io);

    const text = t.out.join('\n');
    assert.equal(t.runs.length, 0);
    assert.match(text, /\[mcp_servers\.seobyagents\]/);
    assert.match(text, /http_headers = \{ Authorization = "Bearer sba_live_x+" \}/);
    assert.match(text, /"url": "https:\/\/seobyagents\.com\/mcp"/);
});

test('--no-claude skips claude even when it is installed', async () => {
    const claude = fakeClaudeOnPath();
    const t = fakeIo({ path: claude.dir });

    await main(['init', '--key', KEY, '--no-claude'], t.io);

    assert.equal(t.runs.length, 0);
    assert.ok(t.out.some((line) => line.includes('Skipped automatic Claude Code setup')));
    assert.ok(!t.out.some((line) => line.includes('not installed')));
});

test('init without --key makes a key once and reuses the saved one after', async () => {
    const t = fakeIo();

    await main(['init'], t.io);
    const first = readFileSync(keyPath(t.home), 'utf8').trim();
    await main(['init'], t.io);
    const second = readFileSync(keyPath(t.home), 'utf8').trim();

    assert.match(first, KEY_PATTERN);
    assert.equal(first, second);
    assert.match(generateKey(), KEY_PATTERN);
    assert.notEqual(generateKey(), generateKey());
});

test('SEOBYAGENTS_URL points every URL at another server', async () => {
    const claude = fakeClaudeOnPath();
    const t = fakeIo({ path: claude.dir, env: { SEOBYAGENTS_URL: 'http://seobyagents.test/' } });

    await main(['init', '--key', KEY], t.io);

    assert.equal(t.requests[0].url, 'http://seobyagents.test/api/sba/v1/whoami');
    assert.ok(t.out.includes(`  http://seobyagents.test/activate#${KEY}`));
    assert.equal(t.runs[0].args[5], 'http://seobyagents.test/mcp');
});

test('an active key prints the plan and balances, not the activation link', async () => {
    const t = fakeIo({
        whoami: {
            ok: true,
            data: { plan_label: 'Pro', included_left_usd: 82.4, credit_usd: 40, dashboard_url: 'https://seobyagents.com/app' },
        },
    });

    const code = await main(['init', '--key', KEY], t.io);

    assert.equal(code, 0);
    assert.ok(t.out.some((line) => line.includes('Plan: Pro') && line.includes('$82.40') && line.includes('$40.00')));
    assert.ok(!t.out.some((line) => line.includes('/activate#')));
});

test('a malformed --key is refused and nothing is saved', async () => {
    const t = fakeIo();

    const code = await main(['init', '--key', 'sk_live_nope'], t.io);

    assert.equal(code, 2);
    assert.throws(() => readFileSync(keyPath(t.home)));
    assert.equal(t.requests.length, 0);
});

test('an unreachable server keeps the key and exits 1', async () => {
    const t = fakeIo();
    t.io.fetch = async () => {
        throw new Error('ECONNREFUSED');
    };

    const code = await main(['init', '--key', KEY, '--no-claude'], t.io);

    assert.equal(code, 1);
    assert.equal(readFileSync(keyPath(t.home), 'utf8').trim(), KEY);
    assert.ok(t.err.some((line) => line.includes('ECONNREFUSED')));
});

test('account checks receive an abort signal and a timeout preserves the saved key', async () => {
    const t = fakeIo();
    t.io.fetch = async (_url, init) => {
        assert.ok(init.signal instanceof AbortSignal);
        throw new DOMException('The operation timed out', 'TimeoutError');
    };

    assert.equal(await main(['init', '--key', KEY, '--no-claude'], t.io), 1);
    assert.equal(readFileSync(keyPath(t.home), 'utf8').trim(), KEY);
    assert.ok(t.err.some((line) => line.includes('timed out')));
    assert.equal(await main(['whoami'], t.io), 1);
});
