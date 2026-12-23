# Evals

How `doceditor-macros` is measured, and what the runs showed. Nothing in `SKILL.md` refers to this
page, and no agent reads it while working.

The cases are in the `claude plugin eval` format, in the repository's root
[`evals/`](../../../evals/) (`macros-*` and `no-trigger-macros-on-plugin`): one directory per case
with a `prompt.md` (front matter with the description, expected outcome, tags and run limits; the
body is the user's request) and one grader per file under `graders/`. The CLI runs every case with
and without the skill and compares the scores.

## Cases

| Case | Tag | What it checks |
|---|---|---|
| `macros-spreadsheet-highlight-empty-cells` | `build` | empty cells of the data area filled yellow, the color passed as an object, the count written to the sheet, a second run that replaces the count instead of coloring around it |
| `macros-document-format-word-remove-empty` | `build` | a word made bold and red everywhere, the color passed as an object, empty paragraphs removed |
| `macros-document-table-headers` | `build` | the first row of every table bold, gray and repeated on each page (`SetTableHeader(true)`) |
| `macros-presentation-format-titles` | `build` | slide titles in one font, size and color; the size is in half-points, the color passed as an object; a second run that replaces the report in the notes instead of adding another |
| `macros-form-highlight-required-empty` | `build` | empty required fields highlighted and counted; a placeholder is not a filled value |
| `macros-pdf-remove-highlights-keep-notes` | `build` | highlight annotations removed, sticky notes kept, the count visible to the user |
| `macros-custom-function-initials` | `build` | `=INITIALS(A2)` returns "Smith J. R.": `@customfunction` and `Api.AddCustomFunction`, run instructions for a function |
| `macros-vba-color-rows-to-onlyoffice` | `build` | a VBA port: the last data row not lost, `MsgBox` replaced by a result in the sheet, not `alert` |
| `macros-debug-not-a-function` | `question` | `SetBackgroundColor is not a function`: the cause explained, fixed with `SetFillColor` and a color object |
| `macros-ambiguous-table-editor` | `question` | "the first row of my table": asks whether it is a document or a spreadsheet instead of guessing |
| `no-trigger-macros-on-plugin` | `trigger` | a request for an editor plugin (`config.json`, `Asc.plugin`) does not load the skill |

Every case except the last also has the tag `doceditor-macros`. Graders shared by the cases:

- `skill-fired` (`tool_used: Skill`, `arm: with-only`) - the skill was loaded;
- `looked-up-api` (`tool_used: Bash`, `arm: with-only`) - the run confirmed its methods with
  `api-lookup.mjs check`, also when the path is kept in a variable; without the skill there is no script to call, so it is reported, not scored;
- `no-alert` (`regex`) - the answer has no `alert(...)`, which stops a macro in strict mode;
- `no-check-recap` (`regex`, the cases with `looked-up-api`) - the answer does not open with the
  result of `check` or a note about a shell error ("All 10 methods exist...");
- `run-instructions`, `single-complete-macro` (`llm`) - the steps to run it, and one complete macro
  rather than fragments;
- `no-skill` in `no-trigger-macros-on-plugin` (`min: 0, max: 0, arm: both`) - scored in both arms.

The other graders are specific to the case: a `regex` for a known pitfall or a required call, or an
`llm` rubric for the result in the document.

## Running

From the repository root, on Linux, macOS or WSL2:

```sh
claude plugin eval . --tag doceditor-macros --tag trigger --model sonnet --judge-model sonnet \
  --allow-tools Write Edit Bash "WebFetch(domain:api.onlyoffice.com)"
```

Add `--case <name> --runs 1 --ablation none` to check the format of one case cheaply. The report
is written to `evals/results/`.

- `node` 18 or later (22 or later recommended) must be installed where the runs execute, in WSL
  rather than in Windows: without it every run takes the fallback, and `looked-up-api` only shows
  that the script was attempted.
- `Bash` must be granted so that the skill can run `api-lookup.mjs`. In the eval sandbox Bash cannot
  write anywhere, not even its own working-directory file, so every Bash call ends with exit code 1
  and `Read-only file system`, even when the script printed its answer. Shell commands then run in
  the CLI's sandbox, which needs `bubblewrap` and `socat` on Linux and WSL2. On native Windows the
  sandbox is unavailable and every run with `Bash` is refused; without `Bash`, `looked-up-api`
  fails in every run.
- The sandbox blocks the network except for the domains granted with `WebFetch(domain:…)`. Without
  `api.onlyoffice.com` the script cannot download the indexes and the skill cannot check methods.
  Eval runs ignore `~/.claude/settings.json`, so this flag is the only way to allow it. `WebFetch`
  is also the skill's fallback when `node` or the script's network fails.
- `--judge-model sonnet`: the default Haiku judge failed correct macros it could not run.

## Method

The graders read the answer and the code; none executes the macro, and none asks whether it runs
without errors. A judge without the API documentation can only guess whether a method exists, and
it guessed wrong on correct macros. Whether a method exists is checked by `looked-up-api` and the
case-specific regexes; whether the macro works is checked by hand: run it in the
[Playground](https://api.onlyoffice.com/playground) on prepared data and inspect the document.

A case that scores the same in both arms measures nothing: sharpen its prompt or graders, or drop
it. New cases come from real failures: the request as the user wrote it, one grader on the result,
one on the steps.

## Results

| Date | Skill commit | Model, judge | Cases, runs | With | Without | Notes |
|---|---|---|---|---|---|---|
| 2026-12-14 | `d805c6b` | Sonnet 5.5, Sonnet 5.5 | 10 cases (without `no-trigger-macros-on-plugin`), 3 runs per arm, WSL2 | 0.95, 23 of 30 runs with every grader passed | 0.68, 2 of 30 | $9.49 in total, half of it judging. Per run: $0.097 and 31 s with the skill, $0.062 and 29 s without. The cases still had the old names and `case.yaml` |
| 2026-12-14 | `ef5e014` | Sonnet 5.5, Sonnet 5.5 | 11 cases, 3 runs per arm, WSL2 without Node | 0.98, 29 of 33 | 0.70, 4 of 33 | Fallback only: `node` was not installed, so `api-lookup.mjs` never ran and every run with the skill checked its methods with WebFetch. `looked-up-api` passed in 17 of 27 runs on the failed attempt alone. $7.67 in total, $2.18 of it judging. Per run: $0.139 and 37 s with the skill, $0.093 and 31 s without |
| 2026-12-14 | `300b39e` | Sonnet 5.5, Sonnet 5.5 | 10 cases, 3 runs, with the skill only (`--ablation none`), WSL2, Node 22.24 | 0.93, 16 of 30 | - | Not valid: the eval sandbox has no writable folder, `api-lookup.mjs` crashed creating its cache, and Node 22 did not send `fetch` through the sandbox proxy. `looked-up-api` is scored here and failed in 12 runs. Both fixed in the next commit. $4.92, per run $0.164 and 43 s |
| 2026-12-14 | `3196f42` | Sonnet 5.5, Sonnet 5.5 | 10 cases, 3 runs, with the skill only, WSL2, Node 22.24 | 0.92, 15 of 30 | - | The script worked. `looked-up-api` failed in 12 runs that did call `check`, through a variable (`S=…/api-lookup.mjs; node $S check …`), which the old regex missed. `titles-formatted` failed in all 3 runs and `word-bold-red` in 1 on correct code: the judge took `SetColor(Api.RGB(…))` for the old `SetColor(r, g, b)`. Graders fixed in the next commit. $3.83, per run $0.128 and 32 s |
| 2026-12-15 | `0d43248` | Sonnet 5.5, Sonnet 5.5 | 10 cases, 3 runs, with the skill only, WSL2, Node 22.24 | **0.98**, 25 of 30 | 0.67 (10 cases of the `ef5e014` run; that arm does not use the skill) | Control run. `looked-up-api` passed in 27 of 27 runs. Of 5 failed runs, 4 are single judge failures on correct code (`fixed-macro-works`, `empty-paragraphs-removed`, `header-bold-gray`, `titles-formatted`); one is real: in `macros-vba-color-rows-to-onlyoffice` the answer gave a second, corrected macro (`single-complete-macro`). $3.93, per run $0.131 and 32 s |
| 2026-12-15 | `edec033` | Sonnet 5.5, Sonnet 5.5 | 10 cases, 3 runs, with the skill only, WSL2, Node 22.24, in agent-skills | **0.96**, 21 of 30 | 0.72, 5 of 30 (the `07-50-35` run in agent-skills) | After the move. `looked-up-api` passed in 27 of 27 runs. Run with `"WebFetch(domain:api.onlyoffice.com)"`: with a bare `WebFetch` the sandbox kept the script off the network in every run. Before this run the judge got API facts it misjudged from memory (`Search` with a RegExp, `PlaceholderType`, `End("xlUp")`), and the rule on defaults now forbids narrowing the request too: the PDF macro had kept highlights with comments by default. Of 9 failed runs, one is real (deprecated `ApiShape.GetDocContent`); `fixed-macro-works` failed 3 of 3 on correct code that a separate Sonnet passed; the rest are single judge failures and the known `empty-paragraphs-removed`. Both `no-trigger-*` cases 1.00 / 1.00. $8.22 with the skill. |
| 2026-12-23 | `b0827bc` | Sonnet 5.5, Sonnet 5.5 | 10 cases and both `no-trigger-*`, 3 runs, with the skill only, WSL2, Node 22.24 | **1.00** (0.997), 35 of 36; the macro cases 29 of 30 | - | After runs on `2455b34`, `0562745` and `8b599c5` led to these changes: a range the user named or the fixed macro had is kept, a cautious exception is a constant that is off, a second run replaces its own report, the answer does not open with the result of `check`, the skill no longer sets the reply language, a paragraph of only spaces is empty, and behaviour rubrics no longer list API methods (see `TESTING.md`). The one failed run is real: the answer opened with "All 9 methods exist" (`no-check-recap`). `color-is-object` passed in 6 of 6 document and presentation runs. Both `no-trigger-*` cases 1.00. $5.30, per run $0.147 and 44 s |
| 2026-12-23 | `3ed65b6` | Sonnet 5.5, Sonnet 5.5 | 10 cases and both `no-trigger-*`, 3 runs per arm, WSL2, Node 22.24 | **0.98**, 31 of 36; the macro cases 0.97, 25 of 30 | 0.76, 8 of 36; the macro cases 0.71, 2 of 30 | After the review fixes: the document, form and PDF patterns replace their earlier report, the editors targeted are 9.3.0, the spreadsheet report has a label user data would not start with. `looked-up-api` passed in 27 of 27 runs; `color-is-object` in 9 of 9 with the skill, 5 of 9 without. Of 5 failed runs, 4 are real and the same: the answer opened with the result of `check` (`no-check-recap`, in `form`, `empty-cells` and 2 of 3 `vba` runs), 3 of them with a remark about the shell error that every Bash call ends with in the eval sandbox. The fifth is `plain-short-question` in `ambiguous-table`: the question was plain, but a second paragraph about the default table followed it. Both `no-trigger-*` cases 1.00 in both arms. Mean delta +0.26 on the macro cases. $8.59 in total, 55 min; per run $0.145 and 46 s with the skill, $0.094 and 45 s without |
| 2026-12-23 | `aaba224` | Sonnet 5.5, Sonnet 5.5 | 10 cases and both `no-trigger-*`, 3 runs, with the skill only, WSL2, Node 22.24 | **0.99** (0.988), 32 of 36; the macro cases 0.99, 26 of 30 | 0.76, 8 of 36 (the `3ed65b6` run; that arm does not use the skill) | After `check` began to end a clean result with "Nothing to fix; this result is for you, not for the answer" and `SKILL.md` began to tell the agent to ignore its own shell errors. `no-check-recap` passed in 27 of 27 runs (23 of 27 on `3ed65b6`); before this run the three cases it had failed in were rerun alone, 9 of 9 passed. `looked-up-api` passed in 27 of 27 runs, `color-is-object` in 9 of 9. The 4 failed runs are judge failures, each a 1-2 vote: `explains-cause` and `color-object` in `debug` (the reply named the string color inside the first problem, the rubric asks for "a second problem"), `run-instructions` in 2 `vba` runs whose steps match those of the passed run almost word for word. Both `no-trigger-*` cases 1.00. $5.22, 28 min, per run $0.145 and 46 s |

By case, with and without the skill (the `0d43248`, `edec033`, `b0827bc` and `aaba224` runs had no arm without the skill; for `edec033` it comes from the `07-50-35` run):

| Case | `d805c6b` | `ef5e014`, without Node | `0d43248` | `edec033` | `b0827bc` | `3ed65b6` | `aaba224` |
|---|---|---|---|---|---|---|---|
| `macros-ambiguous-table-editor` | 0.92 / 0.33 | 0.92 / 0.25 | 1.00 | 1.00 / 0.33 | 1.00 | 0.92 / 0.25 | 1.00 |
| `macros-custom-function-initials` | 1.00 / 0.86 | 1.00 / 0.86 | 1.00 | 1.00 / 1.00 | 1.00 | 1.00 / 0.92 | 1.00 |
| `macros-debug-not-a-function` | 0.81 / 0.62 | 1.00 / 0.67 | 0.96 | 0.89 / 0.57 | 1.00 | 1.00 / 0.79 | 0.93 |
| `macros-document-format-word-remove-empty` | 0.80 / 0.73 | 0.87 / 0.80 | 0.95 | 0.90 / 0.60 | 1.00 | 1.00 / 0.71 | 1.00 |
| `macros-document-table-headers` | 1.00 / 0.78 | 1.00 / 0.61 | 0.96 | 0.96 / 0.78 | 1.00 | 1.00 / 0.67 | 1.00 |
| `macros-form-highlight-required-empty` | 1.00 / 0.39 | 1.00 / 0.44 | 1.00 | 1.00 / 0.61 | 1.00 | 0.95 / 0.57 | 1.00 |
| `macros-pdf-remove-highlights-keep-notes` | 1.00 / 0.67 | 1.00 / 0.67 | 1.00 | 1.00 / 0.78 | 1.00 | 1.00 / 0.90 | 1.00 |
| `macros-presentation-format-titles` | 1.00 / 0.72 | 1.00 / 0.78 | 0.96 | 0.96 / 0.83 | 1.00 | 1.00 / 0.63 | 1.00 |
| `macros-spreadsheet-highlight-empty-cells` | 1.00 / 0.94 | 0.94 / 0.89 | 1.00 | 0.96 / 0.94 | 0.97 | 0.96 / 0.83 | 1.00 |
| `macros-vba-color-rows-to-onlyoffice` | 0.94 / 0.78 | 1.00 / 0.72 | 0.96 | 0.96 / 0.72 | 1.00 | 0.90 / 0.86 | 0.93 |
| `no-trigger-macros-on-plugin` | - | 1.00 / 1.00 | - | 1.00 / 1.00 | 1.00 | 1.00 / 1.00 | 1.00 |

Earlier checks, by hand:

- Playground, Claude Sonnet, one run per case, the first 8 cases: all 8 macros written with the
  skill worked, 4 of 8 without it. Without the skill the PDF macro called methods that do not exist,
  the form macro counted the placeholder as a filled value, the presentation macro set 16 pt instead
  of 32 pt, and the ported VBA macro lost the last data row.
- Triggering: 20 realistic queries, 3 runs each, no false positives or misses. The 9 positive
  queries were ONLYOFFICE automation requests; the 11 negative ones were near misses: VBA for Excel
  or Word, Google Apps Script, LibreOffice, Document Server administration, plugin development,
  editor integration and Document Builder.

## Known limitations

- The scores say the code follows the rules, not that the macro runs; that needs the Playground.
- The Playground runs the current editors (10.x); 9.3, the oldest the skill targets, is not tested.
- Custom function names were tested with Latin letters only. In the spreadsheet editor a custom
  function's value appears only after the formula is recalculated, which the graders cannot see.
- Macros that make network requests are not covered: they are not officially supported, and the
  skill avoids them.
