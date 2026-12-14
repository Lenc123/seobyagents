// SeoByAgents CLI core. Zero dependencies: Node's own fs, crypto and child_process only.
// Every side effect (network, processes, files, output) comes in through `io`, so tests can fake it.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { accessSync, constants } from 'node:fs';
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import { delimiter, join } from 'node:path';

export const DEFAULT_URL = 'https://seobyagents.com';
export const KEY_PATTERN = /^sba_live_[A-Za-z0-9_-]{43}$/;
export const SERVER_NAME = 'seobyagents';
export const REQUEST_TIMEOUT_MS = 15_000;

export function baseUrl(env = process.env) {
    return (env.SEOBYAGENTS_URL || DEFAULT_URL).replace(/\/+$/, '');
}

export function generateKey() {
    return 'sba_live_' + randomBytes(32).toString('base64url');
}

export function keyPath(home) {
    return join(home, '.config', 'seobyagents', 'key');
}

export async function readStoredKey(home) {
    try {
        const key = (await readFile(keyPath(home), 'utf8')).trim();

        return KEY_PATTERN.test(key) ? key : null;
    } catch {
        return null;
    }
}

/** The key file is readable by its owner only (0600), in a 0700 folder. */
export async function storeKey(home, key) {
    const dir = join(home, '.config', 'seobyagents');
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const file = keyPath(home);
    await writeFile(file, key + '\n', { mode: 0o600 });
    await chmod(file, 0o600);

    return file;
}

export function activationUrl(base, key) {
    return `${base}/activate#${key}`;
}

export function claudeAddArgs(base, key) {
    return [
        'mcp',
        'add',
        '--transport',
        'http',
        SERVER_NAME,
        `${base}/mcp`,
        '--header',
        `Authorization: Bearer ${key}`,
    ];
}

export function codexConfig(base, key) {
    return [
        `[mcp_servers.${SERVER_NAME}]`,
        `url = "${base}/mcp"`,
        `http_headers = { Authorization = "Bearer ${key}" }`,
    ].join('\n');
}

export function cursorConfig(base, key) {
    return JSON.stringify(
        {
            mcpServers: {
                [SERVER_NAME]: {
                    url: `${base}/mcp`,
                    headers: { Authorization: `Bearer ${key}` },
                },
            },
        },
        null,
        2,
    );
}

/** The first executable named `command` on PATH, or null. */
export function findOnPath(command, env = process.env) {
    const extensions =
        process.platform === 'win32'
            ? (env.PATHEXT || '.EXE;.CMD;.BAT').split(';')
            : [''];
    for (const dir of (env.PATH || '').split(delimiter)) {
        if (!dir) {
            continue;
        }
        for (const ext of extensions) {
            const candidate = join(dir, command + ext);
            try {
                accessSync(candidate, constants.X_OK);

                return candidate;
            } catch {
                // Not here.
            }
        }
    }

    return null;
}

/**
 * GET /api/sba/v1/whoami. Returns the parsed envelope, or { ok: false, unreachable: true }.
 * The key goes in the Authorization header only, never in a URL.
 */
export async function whoami(base, key, fetchImpl = fetch) {
    try {
        const response = await fetchImpl(`${base}/api/sba/v1/whoami`, {
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            headers: {
                Accept: 'application/json',
                Authorization: `Bearer ${key}`,
                'User-Agent': 'seobyagents-cli',
            },
        });
        const body = await response.json().catch(() => null);
        if (body && typeof body === 'object') {
            return { status: response.status, ...body };
        }

        return {
            ok: false,
            status: response.status,
            unreachable: true,
            message: `HTTP ${response.status}`,
        };
    } catch (error) {
        return { ok: false, unreachable: true, message: String(error?.message ?? error) };
    }
}

export function parseArgs(argv) {
    const args = { command: null, key: null, noClaude: false, help: false };
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === '--key') {
            args.key = argv[++i] ?? '';
        } else if (arg.startsWith('--key=')) {
            args.key = arg.slice(6);
        } else if (arg === '--no-claude') {
            args.noClaude = true;
        } else if (arg === '-h' || arg === '--help') {
            args.help = true;
        } else if (!args.command && !arg.startsWith('-')) {
            args.command = arg;
        } else {
            args.unknown = arg;
        }
    }

    return args;
}

export const HELP = `seobyagents: connect your AI agent to SeoByAgents

Usage:
  npx seobyagents init [--key sba_live_...] [--no-claude]
  npx seobyagents whoami

init     Makes a key (or uses --key, or the one saved before), saves it to
         ~/.config/seobyagents/key, checks it, prints the activation link if
         it is not paid yet, and adds the MCP server to Claude Code when the
         claude command is installed. Otherwise it prints the Codex and Cursor
         config.
whoami   Shows the plan and balances of the saved key.

Environment:
  SEOBYAGENTS_URL   Use another server (default ${DEFAULT_URL}).
`;

function defaultIo() {
    return {
        env: process.env,
        home: process.env.HOME || process.env.USERPROFILE || '.',
        fetch: globalThis.fetch,
        run: (command, args) => spawnSync(command, args, { stdio: 'inherit' }),
        out: (line) => process.stdout.write(line + '\n'),
        err: (line) => process.stderr.write(line + '\n'),
    };
}

function money(value) {
    return typeof value === 'number' ? `$${value.toFixed(2)}` : '$0.00';
}

function printAccount(io, envelope) {
    const data = envelope.data ?? {};
    io.out(
        `Key is active. Plan: ${data.plan_label ?? 'Credit'}. Included usage left: ${money(data.included_left_usd)}. Credit: ${money(data.credit_usd)}.`,
    );
    if (data.dashboard_url) {
        io.out(`Dashboard: ${data.dashboard_url}`);
    }
}

export async function runInit(args, io) {
    const base = baseUrl(io.env);
    let key = args.key;
    let source = 'given';

    if (key !== null && !KEY_PATTERN.test(key)) {
        io.err(
            'That is not a SeoByAgents key. Keys look like sba_live_ followed by 43 letters, digits, - or _.',
        );

        return 2;
    }
    if (key === null) {
        key = await readStoredKey(io.home);
        source = 'saved';
    }
    if (key === null) {
        key = generateKey();
        source = 'new';
    }

    const file = await storeKey(io.home, key);
    io.out(
        source === 'new'
            ? `Made a new key and saved it to ${file} (only you can read it).`
            : `Saved the key to ${file} (only you can read it).`,
    );

    const me = await whoami(base, key, io.fetch);
    let exit = 0;
    if (me.ok) {
        printAccount(io, me);
    } else if (me.error?.code === 'ACTIVATION_REQUIRED') {
        io.out('');
        io.out('This key is not active yet. Open this link to pick a plan or credit:');
        io.out(`  ${activationUrl(base, key)}`);
        io.out('Then run: npx seobyagents whoami');
    } else if (me.unreachable) {
        io.err(`Could not reach ${base} (${me.message}). The key is saved; run npx seobyagents whoami later.`);
        exit = 1;
    } else {
        io.err(`${base} answered: ${me.error?.message ?? 'an unknown error'}`);
        exit = 1;
    }

    io.out('');
    const claude = args.noClaude ? null : findOnPath('claude', io.env);
    if (claude) {
        io.out('Adding SeoByAgents to Claude Code...');
        const result = io.run(claude, claudeAddArgs(base, key));
        if (result?.status === 0) {
            io.out('Done. Open Claude Code and ask: "Set up SeoByAgents for me. Call whoami first."');
        } else {
            io.err('claude mcp add did not finish. If seobyagents is already there, remove it with:');
            io.err(`  claude mcp remove ${SERVER_NAME}`);
            io.err('and run npx seobyagents init again.');
            exit = exit || 1;
        }
    } else {
        io.out(args.noClaude
            ? 'Skipped automatic Claude Code setup (--no-claude). Use one of these:'
            : 'Claude Code is not installed here, so nothing was added. Use one of these:');
        io.out('');
        io.out('Claude Code:');
        io.out(`  claude ${claudeAddArgs(base, key).map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ')}`);
        io.out('');
        io.out('Codex (~/.codex/config.toml):');
        io.out(codexConfig(base, key));
        io.out('');
        io.out('Cursor (~/.cursor/mcp.json):');
        io.out(cursorConfig(base, key));
    }

    return exit;
}

export async function runWhoami(io) {
    const base = baseUrl(io.env);
    const key = await readStoredKey(io.home);
    if (!key) {
        io.err('No saved key. Run: npx seobyagents init');

        return 2;
    }
    const me = await whoami(base, key, io.fetch);
    if (me.ok) {
        printAccount(io, me);

        return 0;
    }
    if (me.error?.code === 'ACTIVATION_REQUIRED') {
        io.out('This key is not active yet. Open this link to pick a plan or credit:');
        io.out(`  ${activationUrl(base, key)}`);

        return 1;
    }
    io.err(me.unreachable ? `Could not reach ${base} (${me.message}).` : `${base} answered: ${me.error?.message ?? 'an unknown error'}`);

    return 1;
}

export async function main(argv, overrides = {}) {
    const io = { ...defaultIo(), ...overrides };
    const args = parseArgs(argv);

    if (args.help || !args.command) {
        io.out(HELP);

        return args.help ? 0 : 2;
    }
    if (args.unknown) {
        io.err(`Unknown option: ${args.unknown}\n`);
        io.out(HELP);

        return 2;
    }
    if (args.command === 'init') {
        return runInit(args, io);
    }
    if (args.command === 'whoami') {
        return runWhoami(io);
    }
    io.err(`Unknown command: ${args.command}\n`);
    io.out(HELP);

    return 2;
}
