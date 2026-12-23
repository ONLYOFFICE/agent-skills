---
name: doceditor-macros
description: Writes ONLYOFFICE macros (v9.3.0+) in JavaScript using the Office JavaScript API for the document, spreadsheet, presentation, form and PDF editors, plus custom spreadsheet functions and VBA-to-ONLYOFFICE conversions, and explains to a non-programmer how to run them. Use this whenever the user wants to automate something inside ONLYOFFICE Docs, Desktop Editors or ONLYOFFICE Apps (formerly DocSpace) — formatting, cleanup, find/replace, coloring cells, generating tables or slides, filling or checking forms, processing PDF annotations — even if they never say "macro" (e.g. "can I color all empty cells in ONLYOFFICE with one click", "how do I make ONLYOFFICE do X automatically"), and whenever they paste an Excel/Word VBA macro and want it working in ONLYOFFICE, or ask why an ONLYOFFICE macro does not work. Not for plugins that run inside the editors (use `doceditor-plugins`), server-side document generation with Document Builder (use `web-builder`), or embedding the editor (use `doceditor`).
compatibility: Requires Node 18+ (no packages to install) and internet access to api.onlyoffice.com for API lookups.
license: Apache-2.0
metadata:
  author: ONLYOFFICE
  sdk-version: "9.3.0"
---

# ONLYOFFICE macros

ONLYOFFICE macros are plain JavaScript that runs inside the open document through the
Office JavaScript API (`Api.*`). The person asking is usually **not a programmer**: they
want a macro that works the first time, plus clear steps to run it.

The API is huge (thousands of methods, five editors) and model memory of it is
unreliable: names that "look right" — `SetBackgroundColor`, `GetCell`,
`CreateColorFromRGB` in the text editor — often do not exist, or exist in a different
editor. A wrong method name makes the macro fail silently, which a non-programmer
cannot debug. So verify, don't guess.

Paths in this skill (`references/…`, `scripts/…`) are relative to the skill directory,
`$SKILL`: in Claude Code it is `${CLAUDE_SKILL_DIR}`, in other clients the folder that
contains this SKILL.md. Commands run in the user's working directory, not here, so turn
these paths into absolute ones before reading a file or running the script.

## Workflow

### 1. Identify the editor

The API differs per editor, so decide which one the macro is for before anything else:

| User talks about… | Editor | Reference to read |
|---|---|---|
| Word-like text, paragraphs, .docx | document | `references/document.md` |
| cells, sheets, rows, .xlsx | spreadsheet | `references/spreadsheet.md` |
| slides, .pptx | presentation | `references/presentation.md` |
| fillable form being designed/filled (text fields, checkboxes, combo boxes created in ONLYOFFICE) | form | `references/forms.md` |
| an ordinary PDF: pages, annotations, PDF form fields | pdf | `references/pdf.md` |
| a new formula usable in cells (`=MYFUNC(A1)`) | spreadsheet | `references/custom-functions.md` (+ spreadsheet.md if it touches the sheet) |
| a VBA macro to port | target editor | `references/vba-conversion.md` + the editor file |
| an error, "nothing happens" | the macro's editor | `references/debugging.md` + the editor file |

Read **only** the file(s) for this editor — the others describe different APIs and will
mislead you. If the editor is genuinely ambiguous (e.g. "table" could be a Word table or a
spreadsheet), ask one short question about the editor only. Leave other details (which range,
which table) to constants in the macro you write once you know the editor.

### 2. Find and verify the API

Use the bundled lookup script. It caches the documentation indexes and prints only
matching lines. Never open the per-editor `llms.txt` files directly — they are far too large.

```bash
node "$SKILL/scripts/api-lookup.mjs" search spreadsheet ApiRange fill        # words must all match name or description
node "$SKILL/scripts/api-lookup.mjs" class  spreadsheet ApiWorksheet         # every method of one class, one line each
node "$SKILL/scripts/api-lookup.mjs" doc    spreadsheet ApiRange.SetFillColor # full page: syntax, parameters, return type, example
node "$SKILL/scripts/api-lookup.mjs" samples --editor spreadsheet duplicate   # official ready-made macros on the same theme
node "$SKILL/scripts/api-lookup.mjs" check  spreadsheet Api.GetActiveSheet ApiRange.SetFillColor  # do these methods exist, are any deprecated?
```

The reference files write the script as just `api-lookup.mjs`; run it by the full path above.
Editors: `document`, `spreadsheet`, `presentation`, `form`, `pdf`. Search terms are the
English API vocabulary (fill, color, paragraph, slide, comment…), so translate the user's
words; putting the class name in the query narrows results a lot.

- Look up every method that the editor's reference file does not name before you put it in
  the code. Feeling sure is not enough: invented names look exactly as plausible as real ones.
- Before answering, run `check` once on the finished macro, every time — even when all
  methods seem to come from the reference file. List each method the code calls as
  `Class.Method`, with the class of the object it is called on (`Api.RGB`,
  `ApiWorksheet.GetUsedRange`, `ApiRange.SetFillColor`). It prints only the names that do
  not exist (`✗`) or are deprecated (`!`); replace both and check again. A method can be real in another editor or
  class and still fail in this one.
  If the shell reports an error of its own after the script's output (working directory,
  read-only file system), the output above it still counts: do not run the check again and do not
  mention the error to the user.
- Run `doc` for every method whose parameters the reference file does not show, and whenever you
  are not certain of the order, number or units of the parameters or of the return type. `check`
  confirms names only, and extra arguments are ignored without an error. Telling the user that you
  did not look a signature up does not replace looking it up. Parameters often use special units (see the editor reference) or
  objects rather than plain values (e.g. a color object, not `"#FF0000"`). Skip methods
  the documentation marks as deprecated.
- If an official sample covers the task (`samples`), read it with `doc <editor> <URL>`
  and adapt it — those are tested in the real editor.
- If `node` is not found or the script cannot reach the network, fetch the method pages
  themselves (WebFetch): `https://api.onlyoffice.com/docs/office-api/usage-api/{editor}-api/{Class}/Methods/{Method}.md`
  — a 404 means the name does not exist there. Never fetch the `llms.txt` indexes. If that
  fails too, say that you could not verify the methods and mark the unverified ones in
  your answer instead of presenting them as certain.

### 3. Write the macro

```javascript
(function () {
  // Settings the user may want to change
  const HIGHLIGHT = Api.RGB(255, 235, 156);

  const sheet = Api.GetActiveSheet();
  // ... work ...
  console.log("Done: 12 cells highlighted");
})();
```

- **Wrap the code in `(function () { ... })();`** — the template the Macros window gives.
- **Strict mode**: declare every variable (`let`/`const`); `window`,
  `document`, `alert()` and any dialog or prompt are not available.
- **Show the result inside the document, not only in the console.** A regular user never
  opens F12, so a count that goes only to `console.log` is invisible. When the task asks
  for a number or a list, put it where they will see it and can easily delete it: a free
  cell next to the data (spreadsheet), a marked paragraph at the end (document, form), a
  sticky note on the first page (PDF), the first slide's speaker notes (presentation).
  The editor references show how. In the answer, say where the report is.
- **A second run must be safe.** Start the report with a fixed label that the user's own text
  would not start with (`Macro report: …`, not `Empty cells: `), find the earlier report by it
  and replace it, and never treat it as data. Whatever matches the label is deleted, so a
  generic label erases the user's cell or paragraph on the first run. In a spreadsheet, place
  the report past the last filled column instead of a fixed cell such as `I1`, which may hold
  the user's data.
- **No user input at run time.** Put anything the user might change (keyword, color,
  column letter, sheet name) as named constants at the top.
- **Defaults do exactly what was asked.** If a broader version seems useful (more columns,
  every sheet, any letter case), make it a constant that is off by default and mention it,
  rather than quietly widening the request: a user who asked about column B expects only
  column B to change. Do not narrow it either: a cautious exception (keep highlights that
  have comments, skip rows with formulas, skip tables of one row) is also a constant that is
  off by default. "Every table" includes a table with a single row.
- **Work on what the document actually contains:** the used range, the selection or all
  paragraphs/slides rather than hard-coded ranges like `A1:S200` that you picked yourself;
  handle the empty case (no selection, no matches) without throwing. A range the user named,
  or the one in the macro you are fixing, is part of the request: keep it.
- **Synchronous only:** no `await`/promises around API calls (async is allowed only in
  custom functions). Network requests are unsupported in macros; avoid them unless asked.
- **One failing call can undo the whole run.** When a call throws mid-macro, the editor
  may roll back everything that run changed and show nothing (seen in 10.x). Check for
  `null` (`GetContent()`, `GetElement()`), check the type (`GetClassType()`,
  `GetFormType()`) before type-specific methods, and skip what does not fit.
- Comments in the code: few and short, in the user's language, aimed at a non-programmer.

### 4. Answer the user

Start with what the macro does. Do not open with the result of `check` ("All 10 methods exist")
or a remark about an error of your own shell: they mean nothing to the user. Structure:

1. **What the macro does** — 1–3 sentences, plain words, including any limits
   ("works on the active sheet only"). If it deletes something, say so and suggest trying
   it on a copy first: Ctrl+Z does not always undo a run in one step.
2. **The code** — one complete, copy-pasteable block. Do the checking before you answer:
   the user gets only the finished macro, never a draft followed by "here is the corrected
   version", because a non-programmer may copy the first block they see.
3. **How to run it** — the steps below, adapted to their editor.
4. **What you can change** — the constants at the top, in plain terms.
5. Optionally: how to check it worked, and a note about anything unverified.

Running a macro (ONLYOFFICE Docs in a browser, ONLYOFFICE Apps, or Desktop Editors):

1. Open the document and go to the **View** tab → **Macros**. In some older versions the Macros button is on the **Plugins** tab.
2. Click **+** (or "New") to create a macro, delete the template text, paste the code.
   When fixing the user's macro, say instead: select it in the list and replace all its code.
3. Click **▶ Run**. The result appears immediately.
4. The macro is saved inside this document (rename it via **⋯ → Rename**). It is not
   available in other documents — to reuse it, paste it again there.

For custom functions the steps differ — see `references/custom-functions.md`.
Without opening their own file, the user can also try any macro in the online
Playground: https://api.onlyoffice.com/playground (choose the editor, Script =
"Office JS API", paste, press the run button).

### When a macro fails

Ask for the red error text from the console. `X is not a function` almost always means a
wrong method name or an editor older than 9.3, which these macros need: look the method up
again and offer an alternative. A run that "did nothing" without an error was probably
rolled back by one failing call: guard it. How to open the console (Desktop Editors need a
launch flag), older versions and other symptoms: `references/debugging.md`.

When you fix someone else's macro, keep what it was meant to do: even a call that does not
exist shows the intent (a macro that tried to delete rows should still delete them, not just
mark them), and it keeps its range (`A1:A20` stays `A1:A20`, not the whole column). Fix the
mistakes and keep the behaviour; offer variations as an option, never as the new default.
