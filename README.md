# SeoByAgents client

SeoByAgents gives AI agents SEO tools over MCP and REST: Google Search Console, keyword and SERP data, rank checks, AI visibility checks, listicle hunting and backlinks. Each paid call is charged in US dollars from a prepaid wallet, and every reply says what it cost and what is left.

This repository holds what runs on your side:

- `seobyagents`, a small command-line tool that makes a key and connects your agent.
- A Claude Code plugin with the MCP server and seven skills.
- `server.json` for the MCP registry.

The server itself is not in this repository.

## Quick start

```sh
npx seobyagents init
```

`init` does four things:

1. Makes an API key (`sba_live_...`), or uses the one you pass with `--key`, or the one it saved before.
2. Saves it to `~/.config/seobyagents/key`, readable only by you (mode 0600).
3. Checks the key. If it is not paid yet, it prints your activation link, `https://seobyagents.com/activate#<key>`. Pick a plan or credit there.
4. If the `claude` command is installed, runs `claude mcp add` so Claude Code can use SeoByAgents. If not, it prints the config for Codex and Cursor.

Then check the key at any time:

```sh
npx seobyagents whoami
```

Options:

- `--key sba_live_...` uses a key you already have.
- `--no-claude` prints the configs instead of changing Claude Code.
- `SEOBYAGENTS_URL=https://...` points the tool at another server, for testing.

The tool has no dependencies and needs Node 18 or newer.

## Connect by hand

The MCP server is `https://seobyagents.com/mcp`. Send your key as a Bearer token.

Claude Code:

```sh
claude mcp add --transport http seobyagents https://seobyagents.com/mcp \
  --header "Authorization: Bearer sba_live_..."
```

Codex, in `~/.codex/config.toml`:

```toml
[mcp_servers.seobyagents]
url = "https://seobyagents.com/mcp"
http_headers = { Authorization = "Bearer sba_live_..." }
```

Cursor, in `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "seobyagents": {
      "url": "https://seobyagents.com/mcp",
      "headers": { "Authorization": "Bearer sba_live_..." }
    }
  }
}
```

The Claude app and ChatGPT connect without a key: add `https://seobyagents.com/mcp/claude` or `https://seobyagents.com/mcp/chatgpt` as a connector and sign in when asked.

## Claude Code plugin

```sh
/plugin marketplace add seobyagents/seobyagents
/plugin install seobyagents@seobyagents
```

The plugin reads your key from the `SEOBYAGENTS_API_KEY` environment variable. It adds these skills:

| Skill | What it does | Expected spend |
| --- | --- | --- |
| `seo-setup` | Checks the key, creates the project, links Search Console, first rank check | up to $0.40 |
| `search-console` | Answers questions from your own Search Console data | $0 |
| `keyword-plan` | Turns Search Console data and seed terms into a list of pages to write | about $0.30 |
| `ai-visibility-audit` | Asks ChatGPT, Perplexity, Gemini and Claude about your category, then explains gaps | $1.26 |
| `listicle-hunt` | Finds "best X" lists worth getting onto and drafts pitches | $1.60 |
| `link-building` | Compares link profiles and buys links only after you approve the amount | about $0.40 before buying |
| `weekly-review` | A short weekly report from data you already have | $0 |

Every skill states its expected spend and when the agent must stop and ask you.

## Development

```sh
npm test
```

The tests use `node:test` and never reach the network. `tools.json` is the tool list exported from the server (`php artisan sba:export-tools --url=https://seobyagents.com`); a test checks that every tool a skill names is in it. Export it again when tools change.

## Privacy and support

Privacy policy: https://seobyagents.com/privacy. Questions: support@seobyagents.com.

## License

MIT
