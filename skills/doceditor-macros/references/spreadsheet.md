# Spreadsheet editor macros

Lookup: `api-lookup.mjs <search|class|doc> spreadsheet ...`
Full index (do not read whole): https://api.onlyoffice.com/docs/office-api/usage-api/spreadsheet-api/llms.txt

## Object model

```
Api ─┬─ GetActiveSheet() / GetSheet("Name" | index) / GetSheets() → ApiWorksheet
     ├─ GetSelection()            → ApiRange (current selection)
     ├─ GetRange("Sheet1!A1:B5")  → ApiRange
     ├─ AddSheet("Name"), RGB(r,g,b), HexColor("#RRGGBB") → ApiColor
     └─ Calculate() / RecalculateAllFormulas()
ApiWorksheet ── GetRange("A1:C10"), GetRangeByNumber(row0, col0), GetUsedRange(),
                GetCells(row1, col1), GetRows("2:5"), GetCols("A:C"), GetName(),
                SetColumnWidth(col0, width), AddChart(...), AddShape(...), AddImage(...)
ApiRange ─── GetValue/SetValue, GetText, GetFormula/SetFormula, ForEach(cb),
             SetFillColor, SetFontColor, SetBold, SetNumberFormat, SetBorders,
             Merge/UnMerge, Find/Replace, Delete(shift), Insert(shift), Clear*,
             GetRow()/GetCol() (1-based), GetRowsCount(), Address, AddComment(text, author)
```

Many getters/setters also exist as properties (`range.Value`, `range.Address`,
`range.FillColor`); either style works, keep one style per macro.

## Facts that are easy to get wrong (verified in editor 10.x)

- **Indexing is mixed.** `GetRangeByNumber(0, 0)` is **A1** (0-based), `SetColumnWidth(0, …)`
  is column A (0-based), but `GetCells(1, 1)` is **A1** (1-based) and
  `range.GetRow()`/`GetCol()` return 1-based numbers. When in doubt, use A1 strings:
  `sheet.GetRange("B" + row)`.
- **`GetRangeByNumber(row, col)` is always one cell.** It takes exactly two arguments and silently
  ignores the rest, so `GetRangeByNumber(r, 0, r, 6)` colors only column A. For a block use an
  A1 string: `sheet.GetRange("A" + row + ":G" + row)` (1-based row).
- **Value types depend on the version.** Since 10.0 `GetValue()` returns a number for a numeric
  cell and `true`/`false` for a logical one; up to 9.3 both come as strings (`"-5"`, `"TRUE"`).
  Text is a string and an empty cell is `""` in every version. So do not test
  `typeof value === "number"`: on older editors it silently matches nothing. Use
  `value !== "" && Number(value) < 0`, which works everywhere (text gives `NaN`, which fails any
  comparison; without the `""` check an empty cell counts as 0). In 10.x `Number(true)` is 1: if
  the data has logical values, also skip `typeof value === "boolean"`.
- A multi-cell range gives a 2-D array `[[...],[...]]` of such values. `GetText()` returns what
  is displayed (formatted).
- **Colors are objects.** `SetFillColor(Api.RGB(255, 0, 0))`, not `"red"` or `"#FF0000"`.
  `SetFillColor(null)` / `"No Fill"` clears the fill.
- **Formulas** are set as strings: `range.SetValue("=SUM(A1:A10)")` (or `SetFormula`).
  Results are recalculated after the macro finishes; to read a fresh result in the same
  macro call `Api.Calculate()` first.
- **Used range** (`GetUsedRange()`) includes cells that only have formatting and the area
  under images, so it may be bigger than the data. A report the macro wrote earlier widens it too. When empty
  cells matter, cut it to the first and last non-empty row and column, as in the pattern below.
  Its address: `used.Address` (e.g. `$A$1:$T$35`), size: `GetRowsCount()`,
  `GetColumnsCount()`.
- **Selection:** `Api.GetSelection()` always returns a range (the active cell if nothing
  bigger is selected).
- **Column width** units: one unit ≈ width of one "0" character; row height is in points.
- **Deleting rows:** `sheet.GetRange("5:5").Delete("up")` or
  `range.EntireRow.Delete("up")`; without the argument the direction is guessed from the
  range shape. When deleting in a loop, go **bottom-up**,
  otherwise row numbers shift and rows get skipped.
- **Performance:** every API call costs time, so on thousands of cells avoid one call per
  cell. Read: one `GetValue()` on the whole range, then loop over the 2-D array.
  Write values: build a 2-D array and pass it to one `SetValue(array)` on the whole range.
  Formatting can't be passed as an array, so call `GetRange`/`GetRangeByNumber` only for
  the cells that actually change, as in the pattern below — not for every cell.

## Typical patterns

Loop over the table inside the used range, and write a report that a second run replaces:

```javascript
(function () {
  const HIGHLIGHT = Api.RGB(255, 235, 156);
  const REPORT_LABEL = "Macro report: empty cells: ";
  // Only the exact report text: a user's cell that merely starts like it is data
  const isReport = (v) => typeof v === "string" && v.indexOf(REPORT_LABEL) === 0 &&
    /^\d+$/.test(v.slice(REPORT_LABEL.length));

  const sheet = Api.GetActiveSheet();
  const used = sheet.GetUsedRange();
  const data = used.GetValue();              // 2-D array (or a single value for 1 cell)
  const rows = Array.isArray(data) ? data : [[data]];
  const firstRow = used.GetRow() - 1;        // 0-based, for GetRangeByNumber
  const firstCol = used.GetCol() - 1;

  // Real edges of the table; the report of an earlier run is removed, not counted as data
  let top = -1, bottom = -1, left = Infinity, right = -1;
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      if (isReport(rows[r][c])) {
        sheet.GetRangeByNumber(firstRow + r, firstCol + c).SetValue("");
        rows[r][c] = "";
      }
      if (rows[r][c] === "") continue;
      if (top < 0) top = r;
      bottom = r;
      left = Math.min(left, c);
      right = Math.max(right, c);
    }
  }
  if (top < 0) return;                       // no data on the sheet

  let count = 0;
  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      if (rows[r][c] === "") {
        sheet.GetRangeByNumber(firstRow + r, firstCol + c).SetFillColor(HIGHLIGHT);
        count++;
      }
    }
  }

  // One empty column after the last filled one, so the cell is always free
  sheet.GetRangeByNumber(firstRow + top, firstCol + right + 2).SetValue(REPORT_LABEL + count);
})();
```

Per-cell callback: `range.ForEach(function (cell) { ... cell.GetValue() ... });`

Work on the user's selection: `const range = Api.GetSelection();`

All sheets: `Api.GetSheets().forEach(function (sheet) { ... });`

## Related official samples

`api-lookup.mjs samples --editor spreadsheet <words>` — e.g. highlight
duplicates, conditional formatting, format as table, freeze panes, sort range,
merge/unmerge, convert formulas into values, split data sheets, add chart.
