# Evals

A measuring instrument for the skill, not part of it: nothing in `SKILL.md` references this directory and no agent reads it while working.

The skill's claim is that a generated sample integration holds the editor's contract in every piece it scaffolds - a `document.key` that rotates on a committed revision and survives a restart, a callback that answers exactly `{"error": 0}`, a conversion route that asks for JSON - and that the sample is shaped the way a third party will copy it: a backend that builds without the demo UI, vendored format and template data, and tests written against the contract. None of that fails loudly, so "does it start" proves little. Each scenario runs twice - with the skill in context and without - and is compared. A check the with-skill run passes and the baseline fails is a passage doing real work; a check **both** pass is a passage that can probably be deleted.

## The scenarios

[`evals.json`](evals.json) holds the scenarios:

| # | Name | SKILL.md sections under strain | What it tests |
|---|---|---|---|
| 0 | `sample-app-from-scratch` | the backend-vs-sample-UI decision, the five endpoints, vendored formats and templates, testing | a Go sample asked for the way a person asks for a Friday demo: the five endpoints, the demo page separable from the backend, the key's lifecycle across saves and restarts, the legacy `.doc` path driven by the format table, real blank files, and a test per endpoint and per callback status |
| 1 | `production-ready-react-rust-demo` | hexagonal architecture, infrastructure (compose, nginx), the UI kit, the history contract | a long specification taken literally: ports as traits with the right bounds and a composition root, a compose stack behind one nginx with a CSP and an origin allowlist, the Command Service and the Conversion API as reachable routes, both history event pairs, a UI on the kit's real components, and the kit's AGPL licence raised with the user rather than passed over |

Scenario 0's prompt is written the way someone would actually ask - lowercase, mid-thought - and **never names the mechanism**: no `callbackUrl`, no `document.key`, no "vendor the format table". Recognising which rule a request maps to is the job being measured. Scenario 1 is the opposite on purpose: a specification that names everything, to see whether the skill keeps the contract right when the prompt pushes for breadth.

**No Document Server is needed to grade them** - every assertion is read from the generated project, so a run costs tokens and nothing else. Scenario 1 is long: the agent may install packages and build a Rust and a React project, so give it time and run it only when a change could touch it. Nothing here proves the sample talks to a live editor, only that it obeys the contract the live editor enforces.

## Running them

Same protocol as [`doceditor`'s evals](../../doceditor/evals/README.md): after a change to `SKILL.md`, a reference or a template, before shipping - once, not in a loop. Ask `skill-creator`, which owns it:

```
run the evals for skills/doceditor-integration, iteration-1
```

It spawns two runs per scenario under `<workspace>/iteration-N/eval-<id>/{with_skill,without_skill}/`, grades each against the scenario's `assertions`, and opens a viewer. Run the prompts **verbatim**. Use `without_skill` as the baseline, not `old_skill`.

**Evals run against the staging docs.** The skill links to `api.onlyoffice.com`; before the run, point the whole plugin at staging with the staging `--host apiSite=` command from [`sync-sources`](../../../.claude/skills/sync-sources/SKILL.md#commands), and run its back-to-production command after grading. Don't commit while switched.

[`scripts/signals.mjs`](scripts/signals.mjs) `<run-dir> [<run-dir> ...]` collects regex evidence from a run's outputs so the grader has line-anchored places to look instead of re-reading a whole project per assertion - a hit is evidence, not a verdict. Add `--json` for machine-readable output.

### Keeping the baseline honest

The baseline is only a baseline if it never sees the skill. An exploring agent *will* read sibling directories, and this repo is exactly the sibling that ruins the measurement:

- Run each arm in its own directory away from any checkout of this repo, scoped explicitly to that directory.
- Audit afterwards: grep the transcript for `agent-skills`, `SKILL.md`, `references/`, `templates/`, `evals/`. Where no transcript is persisted, ask the agent to enumerate every file it read outside its working directory.
- Same model and effort settings in both arms, fresh session each.

Baselines are reusable across iterations while the prompt and model are unchanged - copy them forward rather than paying for them again.

## Adding one

The best scenarios come from real failures: turn the report into a scenario, watch it fail, fix the skill, watch it pass. An entry needs a `name`, a `mode` (`build`, `audit`, `explain`), a prompt written as a person would ask, and assertions a grader can settle by reading the output, with the reason in the same sentence where the reason is the point.
