# Release the client and integrations

## npm publication status

`seobyagents@0.1.0` was published on 15 December 2026. A fresh public download
and isolated initialization passed. Do not republish this version.

The original publication procedure, retained for release handover:

1. Review and merge the client changes under the SeoByAgents repository.
2. In an authorized maintainer terminal, run `npm login` and `npm whoami`.
3. Run the release checks below and review the exact archive contents.
4. Publish using `npm publish --access public` and complete npm's authentication
   challenge. Check the package and version before publishing.
5. Verify the version with `npm view seobyagents version` and run
   `npx seobyagents@0.1.0 --help` from outside the checkout.
6. Exercise `init` with an isolated home directory and disposable test account,
   then verify activation and one free account read in a supported client.
   Help output alone is not an onboarding test.

```sh
npm test
npm run check:release
npm run check:live
npm run build:plugins
npm pack --dry-run
```

The plugin build additionally needs Python 3. Paid calls and full OAuth login
are intentionally outside the public discovery smoke check.

## Claude directory source and ChatGPT upload

Claude's developer portal accepts a GitHub source folder. Use
`integrations/claude`, which contains its own manifest, OAuth connection,
README, license and six skills. Run `npm run build:plugins` after editing a
canonical skill: the build synchronizes the directory copies, and
`check:release` rejects stale copies. Commit those files before portal validation.
The connected GitHub account must have push access to the selected source.

For ChatGPT, upload `dist/seobyagents-chatgpt-<version>.zip`. Both directory
packages use `info@seobyagents.com` and exclude the backlink-buying workflow.
The README documents that Google Search Console's production OAuth
configuration is still pending. Remove that limitation only after a successful
production connection test. Local package validation is not a completed
directory submission or an authenticated integration test.

The ChatGPT ZIP uses OpenAI's supported `.codex-plugin/plugin.json` and
`.mcp.json` compatibility layout. Its documented OAuth extension is not
accepted by the generic Agent Plugins 1.0.0 MCP JSON Schema as retrieved on
14 December 2026, so the package does not claim that generic schema. Validate
the OpenAI-specific fields in the upload portal before submission.

## Subsequent npm releases

Configure the package's npm trusted publisher after the first publication:

| Setting | Value |
| --- | --- |
| Organization | `SeoByAgents` |
| Repository | `seobyagents` |
| Workflow | `publish-npm.yml` |
| Environment | `npm` |

Allow direct publishing for that trusted publisher. Create the matching GitHub
environment and apply the team's desired release restrictions. The workflow
uses Node 24, npm OIDC and provenance; no long-lived npm token is needed.
See [npm's trusted publishing instructions](https://docs.npmjs.com/trusted-publishers/).

Update the version in `package.json`, `server.json`, all plugin manifests,
the Claude marketplace entry and `gemini-extension.json`. `check:release`
rejects mismatches. Create a non-prerelease GitHub release tagged `v<version>`
from the tested commit. The workflow checks the tag against package metadata
before publishing. Do not republish a version already on npm.

## Official MCP Registry

`com.seobyagents/seobyagents@0.1.0` was published on 15 December 2026 after DNS ownership verification. The [public registry entry](https://registry.modelcontextprotocol.io/v0.1/servers/com.seobyagents%2Fseobyagents/versions/latest) is active. This remote-server entry does not depend on npm publication.

Future updates require the domain publishing key; GitHub authentication alone does not grant this namespace. Keep private keys outside the repository. Validate the new manifest with the official publisher, publish a new version, and read it back from the registry before recording success.

Reference: [official registry authentication and CLI](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/cli/commands.md).

## Grok marketplace submission

Land the new `.grok-plugin` and OAuth config files first. The external catalog
must point to an existing public commit containing those files, not today's
old `main` or an uncommitted local tree. Obtain its full 40-character SHA with
`git ls-remote https://github.com/SeoByAgents/seobyagents.git HEAD`.

In a checkout of [xAI's marketplace](https://github.com/xai-org/plugin-marketplace),
add a remote source entry for `https://github.com/SeoByAgents/seobyagents.git`,
pin that exact SHA, regenerate the component index and run the upstream
validator. Use the listing copy in [directory submission materials](gtm/directory-submissions.md).

No directory listing is complete until its submission URL, status and final
published URL are recorded in the execution tracker.
