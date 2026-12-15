import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => JSON.parse(readFileSync(resolve(root, file), 'utf8'));
const pkg = read('package.json');
assert.equal(pkg.repository.url, 'git+https://github.com/SeoByAgents/seobyagents.git', 'Repository must match the npm trusted publisher');

assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
if (process.env.RELEASE_TAG) {
    assert.equal(process.env.RELEASE_TAG, `v${pkg.version}`, 'Release tag must match package version');
}
for (const file of ['server.json', '.claude-plugin/plugin.json', '.cursor-plugin/plugin.json', '.grok-plugin/plugin.json', 'gemini-extension.json', 'integrations/chatgpt/.codex-plugin/plugin.json', 'integrations/claude/.claude-plugin/plugin.json']) {
    assert.equal(read(file).version, pkg.version, `${file} version drift`);
}
assert.equal(read('.claude-plugin/marketplace.json').plugins[0].version, pkg.version);
for (const file of ['.cursor-plugin/plugin.json', '.grok-plugin/plugin.json']) {
    const manifest = read(file);
    assert.ok(existsSync(resolve(root, manifest.mcpServers)), `${file}: missing MCP config`);
    assert.ok(existsSync(resolve(root, manifest.skills)), `${file}: missing skills`);
    const server = read(manifest.mcpServers).mcpServers.seobyagents;
    assert.equal(server.url, 'https://seobyagents.com/mcp');
    assert.equal(server.type, 'http');
    assert.equal(server.headers, undefined, 'OAuth discovery must not send a placeholder Bearer token');
}
const extension = read('gemini-extension.json');
assert.equal(extension.mcpServers.seobyagents.httpUrl, 'https://seobyagents.com/mcp');
assert.equal(extension.mcpServers.seobyagents.headers.Authorization, 'Bearer ${SEOBYAGENTS_API_KEY}');
assert.ok(extension.settings.some((s) => s.envVar === 'SEOBYAGENTS_API_KEY' && s.sensitive));
assert.equal(read('server.json').name, 'com.seobyagents/seobyagents');
assert.equal(read('server.json').remotes[0].url, 'https://seobyagents.com/mcp');
const chatgpt = read('integrations/chatgpt/.mcp.json').mcpServers.seobyagents;
assert.equal(chatgpt.url, 'https://seobyagents.com/mcp/chatgpt');
assert.equal(chatgpt.type, 'http');
assert.equal(chatgpt.headers, undefined);
assert.equal(chatgpt.extensions['com.openai'].auth.type, 'oauth');
assert.equal(chatgpt.extensions['com.openai'].auth.client.mode, 'dcr');
assert.equal(read('integrations/claude/.mcp.json').mcpServers.seobyagents.url, 'https://seobyagents.com/mcp/claude');
for (const [surface, manifestPath] of [['claude', '.claude-plugin/plugin.json'], ['chatgpt', '.codex-plugin/plugin.json']]) {
    assert.equal(read(`integrations/${surface}/${manifestPath}`).author.email, 'info@seobyagents.com');
    assert.ok(existsSync(resolve(root, `integrations/${surface}/README.md`)), `${surface}: missing directory README`);
}
for (const skill of ['seo-setup', 'search-console', 'keyword-plan', 'ai-visibility-audit', 'listicle-hunt', 'weekly-review']) {
    assert.equal(readFileSync(resolve(root, `integrations/claude/skills/${skill}/SKILL.md`), 'utf8'),
        readFileSync(resolve(root, `skills/${skill}/SKILL.md`), 'utf8'), 'Run npm run build:plugins to sync the Claude directory folder');
}
assert.ok(!existsSync(resolve(root, 'integrations/claude/skills/link-building')), 'The directory folder must exclude the buying workflow');
console.log(`Release metadata and component paths valid for v${pkg.version}.`);
