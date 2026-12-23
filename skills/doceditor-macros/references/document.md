# Document (text) editor macros

Lookup: `api-lookup.mjs <search|class|doc> document ...`
Full index (do not read whole): https://api.onlyoffice.com/docs/office-api/usage-api/document-api/llms.txt
Tables guide (read when the task is about tables):
https://api.onlyoffice.com/docs/office-api/guides/working-with-tables.md

## Object model

```
Api ── GetDocument() → ApiDocument
       CreateParagraph(), CreateRun(), CreateTable(rows, cols) (older versions: cols, rows — verify), CreateImage(...),
       RGB(r,g,b) / HexColor("#RRGGBB") / CreateRGBColor(r,g,b) → color objects
ApiDocument ── GetElementsCount(), GetElement(i)   top-level blocks only: paragraph | table | blockLvlSdt
               GetAllParagraphs(), GetAllTables(), GetAllComments(), GetAllContentControls(),
               GetAllImages(), GetAllShapes(), GetAllHeadingParagraphs(), GetSections(),
               Search(textOrRegExp, matchCase) → ApiRange[],
               SearchAndReplace({searchString, replaceString, matchCase}),
               GetRangeBySelect() → ApiRange, GetCurrentParagraph(),
               Push(paragraphOrTable) (append at end), InsertContent([...]) (at cursor)
ApiParagraph ── GetText(), AddText(text) → ApiRun, GetRange(), Delete(), SetJc("left|center|right|both"),
                SetStyle(...), GetElementsCount()/GetElement(i) (runs, hyperlinks...), and text formatting
ApiRun / ApiRange ── SetBold, SetItalic, SetUnderline, SetColor(colorObj), SetHighlight("yellow"),
                     SetFontSize(halfPoints), SetFontFamily(name), GetText(), Delete()
ApiTable ── GetRowsCount(), GetRow(i), GetCell(row, col) → ApiTableCell → GetContent() (ApiDocumentContent)
```

Every element has `GetClassType()` ("paragraph", "table", "run", "blockLvlSdt", ...) — use
it to branch when iterating `GetElement(i)`.

## Facts that are easy to get wrong (verified in editor 10.x)

- **`GetText()` includes the paragraph mark**: `"Hello world!\r\n"`. Trim before comparing
  (`p.GetText().trim() === ""` for an empty paragraph). For table cells, use
  `cell.GetText({TableCellSeparator: "", TableRowSeparator: ""})`.
- **A paragraph of only spaces or tabs is empty**: it looks empty to the user, so "empty
  paragraphs" includes it. Trim by default; this is not a widening to put behind a constant.
- **`GetElement(i)` / `GetElementsCount()` see only top-level blocks.** Paragraphs inside
  tables, shapes and content controls are not there; `GetAllParagraphs()` returns more.
  Choose deliberately and mention it in the explanation.
- **Units:** font size in **half-points** (`SetFontSize(24)` = 12 pt); indents/spacing in
  **twips** (1/20 pt, 1440 per inch, ≈567 per cm); drawing/image sizes in **EMU**
  (36 000 per mm, 914 400 per inch).
- **Colors:** `SetColor` takes a color object — `SetColor(Api.RGB(0, 102, 204))` or
  `Api.HexColor("#0066CC")`. The old three-number form `SetColor(r, g, b)` still works but
  is deprecated. `Api.CreateColorFromRGB` does **not** exist in the document editor (it is
  spreadsheet-only). Highlight takes a name: `SetHighlight("yellow")` (names: `api-lookup.mjs doc document Enumeration/highlightColor`).
- **Empty selection:** `GetRangeBySelect()` returns a range with empty text when nothing is
  selected — check `range.GetText() === ""` rather than only `if (range)`.
- **Search** returns `ApiRange[]` you can format directly (`r.SetHighlight("yellow")`,
  `r.SetBold(true)`). It accepts a RegExp too (then matchCase is ignored; use the `i` flag).
  Prefer `SearchAndReplace` for plain replacement — it keeps formatting simpler.
- **Deleting while iterating:** collect elements first, then delete, or iterate
  backwards; deleting shifts indexes.
- A new empty document already contains one empty paragraph; `Push` appends after it.

## Typical patterns

Every paragraph, skipping empty ones:

```javascript
(function () {
  const REPORT_LABEL = "Macro report: paragraphs processed: ";

  const doc = Api.GetDocument();
  const paragraphs = doc.GetAllParagraphs();
  let changed = 0;
  for (let i = 0; i < paragraphs.length; i++) {
    const text = paragraphs[i].GetText();
    // The report of an earlier run is removed, not processed as text
    if (text.indexOf(REPORT_LABEL) === 0) { paragraphs[i].Delete(); continue; }
    if (text.trim() === "") continue;
    // ...
    changed++;
  }
  const report = Api.CreateParagraph();
  report.AddText(REPORT_LABEL + changed);
  doc.Push(report);
  console.log("Paragraphs processed: " + changed);
})();
```

Highlight every occurrence of words:

```javascript
const words = ["important", "deadline"];
words.forEach(function (w) {
  doc.Search(w, false).forEach(function (r) { r.SetHighlight("yellow"); });
});
```

Insert a paragraph at the end: `const p = Api.CreateParagraph(); p.AddText("..."); doc.Push(p);`

## Related official samples

`api-lookup.mjs samples --editor document <words>` — e.g. replace words,
remove extra spaces, remove empty tables, highlight keywords, generate table of contents,
watermark, bookmarks, headers/footers, sort tables, paragraphs to table.
