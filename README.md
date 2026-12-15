# ONLYOFFICE Agent Skills

Skills that teach AI coding agents — Claude Code, Cursor, GitHub Copilot, Codex and any other
client of the open [Agent Skills](https://agentskills.io) format — how to build on the ONLYOFFICE
developer SDKs. Install them once. When a task matches, the agent loads the right skill on its
own, reads the SDK's documentation and types, applies the rules the documentation cannot state,
and checks its work with the scripts the skill carries.

## Skills

| Skill | Ask for | What the agent does | Targets |
|---|---|---|---|
| [`apps-embed-sdk`](skills/apps-embed-sdk/README.md) | "embed our DocSpace file manager in the CRM", "open a document from our page in an editor frame", "why does the embedded frame answer 401" | Embeds ONLYOFFICE Apps (formerly DocSpace) into a web page with the [Embed SDK](https://api.onlyoffice.com/docspace/javascript-sdk/get-started): probes the portal, picks the mode, writes the frame config and the sign-in flow, validates the config offline | Embed SDK **2.2.0** |
| [`apps-plugin-sdk`](skills/apps-plugin-sdk/README.md) | "a context menu action that converts the selected file", "a page in the sidebar listing our rooms", "my plugin installs but the item never appears" | Builds, audits and explains portal plugins with the [Plugins SDK](https://api.onlyoffice.com/docspace/plugins-sdk/get-started): scaffolds a Vite + React project, validates it against the portal's loader, renders every surface in a browser | Plugins SDK **3.0.0**, ONLYOFFICE Apps **4.0** |
| [`apps-ui-kit`](skills/apps-ui-kit/README.md) | "a settings form like the portal's", "a dialog in the DocSpace style in our admin", "the kit's labels are blank" | Builds React 19 screens in your own application with the [ONLYOFFICE UI kit](https://api.onlyoffice.com/docspace/ui-kit/getting-started): picks the components, mounts the providers, uses the prop names the kit reads, checks the result | UI kit **4.0.1** |
| [`doceditor`](skills/doceditor/README.md) | "open documents from our app in the ONLYOFFICE editor", "write the callback handler that saves edits", "why does the editor say the document could not be saved" | Wires the Document Editor into an existing application with the [Docs API](https://api.onlyoffice.com/docs/docs-api/get-started/basic-concepts): assembles the `DocsAPI.DocEditor` config, implements the `callbackUrl` handler, signs JWT tokens, calls the Command Service | Docs API **8.2.0+** |
| [`doceditor-integration`](skills/doceditor-integration/README.md) | "a sample app we can click through and show the team", "integrate ONLYOFFICE with our service from zero", "a demo with a file list and the editor" | Generates a whole editor integration from scratch: project skeleton, a UI on the official editor components or the UI kit, Docker/nginx/compose, and the tests for the result, with each piece built per `doceditor` and `web-converter` | Docs API **8.2.0+** |
| [`doceditor-macros`](skills/doceditor-macros/README.md) | "color every empty cell in my table yellow with one click", "make this Excel VBA macro work in ONLYOFFICE", "my macro says SetBackgroundColor is not a function" | Writes macros for the document, spreadsheet, presentation, form and PDF editors with the [Office JavaScript API](https://api.onlyoffice.com/docs/office-api/get-started/overview.md), custom spreadsheet functions and VBA ports: checks every method against the live documentation, then gives one complete macro and the steps to run it to a user who is not a programmer | Docs editors **7.1.0+** |
| [`doceditor-plugins`](skills/doceditor-plugins/README.md) | "a button in the editor that inserts our signature block", "a right-click action on the selected text", "my context menu item shows up but clicking does nothing" | Builds, fixes and reviews plugins that run inside the editors with the [plugin API](https://api.onlyoffice.com/docs/plugins/get-started/overview.md): the `config.json` kind for the editor versions in use, commands and their data, events the editor actually delivers, context-menu and toolbar items; sets up type checking and validates the folder offline | Docs plugin API **10.0.0** |
| [`web-builder`](skills/web-builder/README.md) | "generate an invoice from this order row", "fill the contract template from the database", "compare two documents into a tracked-changes result" | Generates documents, spreadsheets, presentations and PDFs server side with the [Document Builder API](https://api.onlyoffice.com/docs/docs-api/additional-api/document-builder-api): writes the builder script, passes data in through `argument`, signs the request, polls by the server-issued key | Docs API **8.2.0+** |
| [`web-converter`](skills/web-converter/README.md) | "convert uploaded docx files to PDF", "a bulk csv-to-xlsx job", "why does conversion fail with -8" | Converts files between formats with the [Conversion API](https://api.onlyoffice.com/docs/docs-api/additional-api/conversion-api): validates the format pair, signs the request, polls with a stable key, maps each error code to its cause | Docs API **8.2.0+** |

Every skill is a `SKILL.md` the agent reads whole and a `references/` folder it reads on demand.
The `apps-*` skills, `doceditor-macros` and `doceditor-plugins` add `scripts/` it runs — Node only, no dependencies; `doceditor-integration`
adds `templates/` it copies from, one of them a Python script that runs ONLYOFFICE's own project
generator. What reaches the network is listed under
[What the skills run, send and fetch](#what-the-skills-run-send-and-fetch).

## Install

### Claude Code

Install the `onlyoffice-devtools` plugin from the ONLYOFFICE marketplace,
[ONLYOFFICE/agent-plugins](https://github.com/ONLYOFFICE/agent-plugins); it stays updatable through
`/plugin`, and the skills appear as `onlyoffice-devtools:apps-embed-sdk`,
`onlyoffice-devtools:apps-plugin-sdk`, `onlyoffice-devtools:apps-ui-kit`,
`onlyoffice-devtools:doceditor`, `onlyoffice-devtools:doceditor-integration`,
`onlyoffice-devtools:doceditor-macros`, `onlyoffice-devtools:doceditor-plugins`, `onlyoffice-devtools:web-builder` and
`onlyoffice-devtools:web-converter`:

```
/plugin marketplace add ONLYOFFICE/agent-plugins
/plugin install onlyoffice-devtools@onlyoffice
```

In the VS Code extension, type `/plugins` in the chat: add `ONLYOFFICE/agent-plugins` on the
*Marketplaces* tab, then install `onlyoffice-devtools` on the *Plugins* tab.
`/plugin update onlyoffice-devtools@onlyoffice` installs a newer release. To try a local checkout
without installing: `claude --plugin-dir /path/to/agent-skills`.

### Codex and the ChatGPT desktop app

```
codex plugin marketplace add ONLYOFFICE/agent-plugins
```

Then install `onlyoffice-devtools` from the `ONLYOFFICE` marketplace in the plugin list.
`codex plugin marketplace upgrade onlyoffice` fetches a newer release.

### GitHub Copilot CLI

Copilot CLI reads the same marketplace as Claude Code:

```
copilot plugin marketplace add ONLYOFFICE/agent-plugins
copilot plugin install onlyoffice-devtools@onlyoffice
```

### Cursor and other agents

Clone the repository and copy `skills/*` into a directory your agent scans. `.agents/skills/` in
a project is read by Cursor, Codex and Copilot alike:

```bash
git clone --branch plugin --depth 1 https://github.com/ONLYOFFICE/agent-skills
mkdir -p .agents/skills
cp -r agent-skills/skills/* .agents/skills/
```

Each agent also reads its own directories: `.cursor/skills/` and `~/.cursor/skills/` (Cursor),
`~/.agents/skills/` (Codex), `.github/skills/` and `~/.copilot/skills/` (Copilot). Any other client
of the Agent Skills format can be handed `skills/<name>/SKILL.md` directly.

## What you need

- Node 18 or newer, for the scripts the skills run.
- npm access, for a plugin or a UI kit project the agent scaffolds.
- An ONLYOFFICE Apps workspace — the cloud or your own installation — to probe, embed into or
  upload a plugin to. The skills work without one; the final checks need one.

## What the skills run, send and fetch

The skills collect nothing and send no telemetry; no script reads or stores credentials. Every
script works on local files and stays offline, except for these:

- **`apps-embed-sdk/scripts/probe-portal.mjs`** sends `HEAD` and `GET` requests to the portal named
  on its command line, and to no other host: the SDK bundles, the frame headers of three SDK
  pages, OAuth discovery and the CSP allow-list endpoint. It sends no credentials and no request
  body.
- **`doceditor-macros/scripts/api-lookup.mjs`** sends `GET` requests to `api.onlyoffice.com` over
  HTTPS, and to no other host: the documentation's `llms.txt` indexes, which it caches in the
  system temp folder for three days, and the Markdown page of a method it is asked about. It sends
  no credentials and no request body.
- **The documentation.** The agent reads the SDKs' pages on `api.onlyoffice.com`, the Embed SDK's
  and the editor plugin API's type definitions on `raw.githubusercontent.com`, and, when it weighs a dependency, its download
  count on `api.npmjs.org`.
- **`npm install`.** A plugin project that `apps-plugin-sdk` scaffolds, an application that
  `apps-ui-kit` adds the UI kit to, a project that `doceditor-integration` generates, and an editor
  plugin that `doceditor-plugins` sets up type checking for install their packages from the npm
  registry. The agent runs the install in your project; the scripts never do.
- **`doceditor-integration/templates/scaffold.py`** runs `npx --yes @onlyoffice/create-app@1.0.0`,
  which downloads that package from the npm registry and writes a Next.js project into the
  directory named on its command line. The agent runs it only when the whole stack is
  Next.js/React/TypeScript.
- **What a generated integration vendors.** A project that `doceditor-integration` generates, and a
  conversion script that `web-converter` writes, take the format table from
  `ONLYOFFICE/document-formats` and blank documents from `ONLYOFFICE/document-templates` on GitHub
  (a git submodule, or one download from `raw.githubusercontent.com` at setup), never per request.
  A generated Docker stack pulls the `onlyoffice/documentserver` image and its other base images
  when you start it.
- **`apps-plugin-sdk/scripts/preview-plugin.mjs`** needs Playwright and its Chromium, which
  `npx playwright install chromium` downloads. It serves the plugin from a Vite server on
  `127.0.0.1` and opens it in that browser; nothing leaves the machine.

## Documentation

- [Embed SDK](https://api.onlyoffice.com/docspace/javascript-sdk/get-started) ·
  [Plugins SDK](https://api.onlyoffice.com/docspace/plugins-sdk/get-started) ·
  [UI kit](https://api.onlyoffice.com/docspace/ui-kit/getting-started) ·
  [REST API](https://api.onlyoffice.com/docspace/api-backend/get-started/basic-concepts)
- [Docs API](https://api.onlyoffice.com/docs/docs-api/get-started/basic-concepts) ·
  [Document Builder API](https://api.onlyoffice.com/docs/docs-api/additional-api/document-builder-api) ·
  [Conversion API](https://api.onlyoffice.com/docs/docs-api/additional-api/conversion-api) ·
  [Plugins](https://api.onlyoffice.com/docs/plugins/get-started/overview) ·
  [Office API](https://api.onlyoffice.com/docs/office-api/get-started/overview) ·
  [Macros](https://api.onlyoffice.com/docs/macros/get-started/overview)
- Changing or adding a skill: [CONTRIBUTING.md](CONTRIBUTING.md); checking one:
  [TESTING.md](TESTING.md); releasing: [RELEASING.md](RELEASING.md).

## License

Apache-2.0. See [LICENSE](LICENSE).
