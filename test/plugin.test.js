import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MCP_URL = 'https://seobyagents.com/mcp';
const SKILLS = [
    'seo-setup',
    'search-console',
    'keyword-plan',
    'ai-visibility-audit',
    'listicle-hunt',
    'link-building',
    'weekly-review',
];

const json = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const registry = json('tools.json');
const toolNames = new Set(registry.tools.map((tool) => tool.name));
// Argument names of every tool: a SKILL.md may put these in backticks too.
const argumentNames = new Set(
    registry.tools.flatMap((tool) => Object.keys(tool.input_schema.properties ?? {})),
);
// Response fields the skills refer to.
const responseFields = new Set(['untrusted_text', 'agent_guidance', 'next_actions']);

function skill(name) {
    const text = readFileSync(join(ROOT, 'skills', name, 'SKILL.md'), 'utf8');
    const front = text.match(/^---\n([\s\S]*?)\n---\n/);

    return { text, front: front?.[1] ?? '', body: text.slice(front?.[0].length ?? 0) };
}

function toolsSection(body) {
    const section = body.match(/## Tools\n([\s\S]*?)(\n## |\n*$)/)?.[1] ?? '';

    return [...section.matchAll(/^- `([a-z_]+)`$/gm)].map((m) => m[1]);
}

test('the tool registry export has the 41 tools', () => {
    assert.equal(registry.mcp_url, MCP_URL);
    assert.equal(toolNames.size, 41);
    assert.ok(toolNames.has('whoami'));
});

test('marketplace.json names the MCP server URL and the 7 skills', () => {
    const marketplace = json('.claude-plugin/marketplace.json');
    assert.equal(marketplace.name, 'seobyagents');
    assert.equal(marketplace.plugins.length, 1);

    const plugin = marketplace.plugins[0];
    assert.equal(plugin.mcpServers.seobyagents.url, MCP_URL);
    assert.equal(plugin.mcpServers.seobyagents.type, 'http');
    assert.match(plugin.mcpServers.seobyagents.headers.Authorization, /^Bearer \$\{SEOBYAGENTS_API_KEY\}$/);
    assert.deepEqual(plugin.skills, SKILLS.map((name) => `./skills/${name}`));
    for (const path of plugin.skills) {
        assert.ok(existsSync(join(ROOT, path, 'SKILL.md')), `${path}/SKILL.md`);
    }
    assert.deepEqual(readdirSync(join(ROOT, 'skills')).sort(), [...SKILLS].sort());
});

test('.mcp.json and server.json point at the same MCP URL', () => {
    assert.equal(json('.mcp.json').mcpServers.seobyagents.url, MCP_URL);
    const server = json('server.json');
    assert.equal(server.name, 'com.seobyagents/seobyagents');
    assert.equal(server.remotes[0].type, 'streamable-http');
    assert.equal(server.remotes[0].url, MCP_URL);
    assert.equal(server.remotes[0].headers[0].isSecret, true);
});

for (const name of SKILLS) {
    test(`${name}: frontmatter, expected spend and a stop rule`, () => {
        const { front, body } = skill(name);
        assert.match(front, new RegExp(`^name: ${name}$`, 'm'));
        assert.match(front, /^description: .{80,}$/m);
        assert.match(body, /\*\*Expected spend:\*\* .*\$\d/);
        assert.match(body, /\*\*Stop rule:\*\* .{40,}/);
    });

    test(`${name}: calls only tools that exist in the registry`, () => {
        const { body } = skill(name);
        const listed = toolsSection(body);
        assert.ok(listed.length > 0, 'a ## Tools list');
        for (const tool of listed) {
            assert.ok(toolNames.has(tool), `${tool} is not an SBA tool`);
        }

        // Every backticked snake_case word is a tool, an argument or a known response field.
        for (const [, word] of body.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)) {
            assert.ok(
                toolNames.has(word) || argumentNames.has(word) || responseFields.has(word),
                `\`${word}\` is not a tool, argument or response field`,
            );
        }

        // A tool named in the steps is in the Tools list, except ones offered as a next step with a price.
        for (const [, word] of body.matchAll(/[Cc]all `([a-z_]+)`/g)) {
            assert.ok(listed.includes(word), `${word} is called but not in ## Tools`);
        }
    });
}

// The banned names stay out of this public repo: CI and the release script pass them in BANNED_WORDS (comma list).
const banned = (process.env.BANNED_WORDS ?? '').split(',').map((w) => w.trim()).filter(Boolean);

test('no skill names another product', { skip: banned.length === 0 }, () => {
    const pattern = new RegExp(banned.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i');
    for (const name of SKILLS) {
        const { text } = skill(name);
        assert.doesNotMatch(text, pattern, name);
    }
});
