# Connect your agent

These integration files are prepared in this checkout. A manifest is not a
marketplace listing, and successful public discovery is not an authenticated
client test. See [launch readiness](launch-readiness.md) for verified status.

## Claude and ChatGPT

Add the appropriate URL as a custom remote MCP connector, choose OAuth, and
complete sign-in:

| Client | URL |
| --- | --- |
| Claude | `https://seobyagents.com/mcp/claude` |
| ChatGPT | `https://seobyagents.com/mcp/chatgpt` |

Ask: “Use SeoByAgents to check my account, find my website project and suggest
the first useful Search Console report. Show any paid step before running it.”

Account activation is currently required. A no-card free tier is a proposed
change, not an available offer. Google authorization is separate from connecting
SeoByAgents. See the [hosted documentation](https://seobyagents.com/docs).

`npm run build:plugins` creates directory ZIPs in `dist/` for submission. They
contain six workflows; buying is omitted from the instructions. Verify the
authenticated server also excludes buying tools before submitting.

## Cursor

The root `.cursor-plugin/plugin.json` bundles seven skills and references
`mcp.oauth.json` for OAuth discovery. For a manual MCP connection, merge this
entry into your existing `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "seobyagents": {
      "url": "https://seobyagents.com/mcp"
    }
  }
}
```

Complete the client's sign-in flow. The general `/mcp` endpoint exposes the
full 41-tool catalog, including buying tools. This is not the restricted Claude
or ChatGPT directory endpoint. OAuth metadata has been checked; a complete
Cursor login still needs verification. If using the API-key path, follow the
README's Bearer-token configuration instead.

## Grok Build

From this checkout, register the local marketplace:

```sh
grok plugin marketplace add .
grok plugin install seobyagents
```

Review the plugin's requested access when Grok asks. Its manifest selects
`mcp.oauth.json`, not the Claude Code API-key configuration. The public GitHub
marketplace command is available after these files are released:

```sh
grok plugin marketplace add SeoByAgents/seobyagents
```

This does not submit anything to xAI's official marketplace. That catalog
requires a separate PR pinned to the released source commit.

## Gemini CLI

Test the extension from this checkout:

```sh
gemini extensions link .
```

After release:

```sh
gemini extensions install https://github.com/SeoByAgents/seobyagents
```

The extension requests `SEOBYAGENTS_API_KEY` as a sensitive setting. Enter the
key in the extension settings prompt, never in a chat. Gemini uses `httpUrl`
for Streamable HTTP; its `url` setting is for SSE. The seven skills are in the
standard `skills/` folder. This is a CLI extension, not a Google Connected Apps
listing.

## Codex

Export the saved key from the shell that starts Codex:

```sh
export SEOBYAGENTS_API_KEY="$(cat "$HOME/.config/seobyagents/key")"
```

Merge [examples/codex.toml](../examples/codex.toml) into your existing
`~/.codex/config.toml`. It reads the token from the environment, rather than
storing it in project configuration. Do not replace unrelated configuration.

## Portable skill and OpenClaw / ClawHub

Preview the standalone skill from this checkout without installing it:

```sh
npx skills add . --list
```

Install the umbrella skill into Codex from the checkout:

```sh
npx skills add . --skill seobyagents -a codex
```

The root skill is intentionally self-contained. To browse the seven specialized
skills, use `npx skills add ./skills --list` instead. After release the root
skill can be installed from `SeoByAgents/seobyagents`; individual workflows can
be installed using their GitHub `tree/main/skills/<skill-name>` URL.

The skills CLI requires Node 22.20 or newer at the time of this check, although
the SeoByAgents CLI itself supports Node 18. Installing a skill does not connect
MCP. Configure the remote server in the target agent separately.

The build command also stages `dist/clawhub/seobyagents/SKILL.md` for a ClawHub
submission. No ClawHub publication or OpenClaw end-to-end test has been done.

## Qwen, DeepSeek and Grok Bot

The root skill can be used by compatible skill clients, and the general MCP
endpoint is available to clients supporting Streamable HTTP. Dedicated Qwen,
DeepSeek and Grok Bot installation flows have not been tested; no unsupported
manifest format or directory approval is claimed.

## Format references

- [Cursor plugin schema](https://github.com/cursor/plugins/blob/main/schemas/plugin.schema.json)
- [Grok marketplace and commit pinning](https://github.com/xai-org/plugin-marketplace)
- [Gemini extension reference](https://geminicli.com/docs/extensions/reference/)
- [Gemini MCP transport configuration](https://geminicli.com/docs/tools/mcp-server/)
- [Skills CLI source formats](https://github.com/vercel-labs/skills/blob/main/docs/commands.md)
- [Codex configuration](https://developers.openai.com/codex/config-reference/)
