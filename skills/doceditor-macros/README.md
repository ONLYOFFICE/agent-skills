# ONLYOFFICE Docs Macros Skill

A skill that teaches an AI agent to write **macros for the ONLYOFFICE Docs editors** - the JavaScript snippets a user pastes into View → Macros to automate the document, spreadsheet, presentation, form and PDF editors - and to explain to someone who is not a programmer how to run them. It also covers custom spreadsheet functions (`=MYFUNC(A1)`), porting Excel and Word VBA macros, and fixing macros that fail. Plugins that run inside the editors are the sibling **[`doceditor-plugins`](../doceditor-plugins/README.md)** skill; generating documents on the server with Document Builder is **[`web-builder`](../web-builder/README.md)**.

Macros fail in ways the user cannot see. A method that looks right does not exist, and the editor reports only `is not a function` in a console the user never opens. A color passed as a string, a font size in points instead of half-points, or a form placeholder counted as a filled value does nothing or the wrong thing, silently. A macro that reports with `alert` stops in strict mode. This skill makes the agent check every method against the live documentation before answering, and encodes the per-editor facts that models get wrong. The body is [`SKILL.md`](SKILL.md).

## What to ask for

- "in my orders table, can I gray out every row whose status is 'Cancelled'?"
- "a function for the spreadsheet that counts working days between two dates"
- a pasted VBA macro with "we moved to ONLYOFFICE and this no longer works"
- "my macro says SetBackgroundColor is not a function"

The answer, in the user's language, is one complete macro, the steps to run it, the settings at the top of the code the user may change, and where to look for the result.

## What it carries

- [`references/`](references/) - one file per editor (`document.md`, `spreadsheet.md`, `presentation.md`, `forms.md`, `pdf.md`) with the object model, units and pitfalls; `custom-functions.md`, `vba-conversion.md` (VBA → Office API), `debugging.md` (the console in Desktop Editors, symptoms, older versions).
- [`scripts/api-lookup.mjs`](scripts/api-lookup.mjs) - searches the documentation's `llms.txt` indexes and checks that methods exist, printing only the matching lines. It reads `api.onlyoffice.com` over HTTPS and nothing else, and caches the indexes in the system temp folder for 3 days. Node 18+, no packages. How it works: [`scripts/README.md`](scripts/README.md).

```sh
node scripts/api-lookup.mjs check spreadsheet Api.RGB ApiRange.SetFillColor
```

## Installing it

As part of the `onlyoffice-devtools` plugin - see [Install](../../README.md#install) in the root README. On its own: copy `SKILL.md`, `references/` and `scripts/api-lookup.mjs` to where your agent scans for skills (for example `~/.claude/skills/doceditor-macros/`); the rest of this directory is for maintaining the skill.

## What it targets

The [Office JavaScript API](https://api.onlyoffice.com/docs/office-api/get-started/overview.md) and [macros](https://api.onlyoffice.com/docs/macros/get-started/overview.md) of ONLYOFFICE Docs editors **v9.3.0+**. Methods the docs mark as deprecated are avoided. Custom function names were checked with Latin letters only.

## Maintaining it

The references keep only the facts that are easy to get wrong, with links to the live pages; links and the pinned version are declared in [`sources.json`](sources.json). When the API changes, update the reference that owns the fact, then run the [evals](evals/README.md) and check the macros in the [Playground](https://api.onlyoffice.com/playground). The scores with and without the skill are in the [results tables](evals/README.md#results). If the format of `llms.txt` changes, see [`scripts/README.md`](scripts/README.md).
