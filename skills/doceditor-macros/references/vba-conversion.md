# Converting VBA macros to ONLYOFFICE

ONLYOFFICE cannot run VBA. The logic has to be rewritten in JavaScript against the Office
API. Guide: https://api.onlyoffice.com/docs/macros/guides/converting-vba-macros.md
(ONLYOFFICE 9.0+ also has an AI converter in the Macros window — "Convert from VBA" — you
may mention it, but your own conversion should be verified method by method.)

## Approach

1. Read the VBA and write down, in plain words, what it does (ranges, loops, conditions,
   side effects). Tell the user this summary — it catches misunderstandings early.
2. Map each object/operation to the Office API with `api-lookup.mjs search/doc`. Many
   spreadsheet API members are deliberately named after VBA (Range, Value, EntireRow,
   Find, Calculate, WorksheetFunction...), but signatures and indexing differ — verify.
3. List anything that has **no equivalent** and say what you did instead.

## Common mappings (spreadsheet)

| VBA | ONLYOFFICE JS |
|---|---|
| `Sub Name() ... End Sub` | `(function () { ... })();` |
| `Dim x As Long` | `let x;` (declaration required — strict mode) |
| `ActiveSheet` / `Worksheets("Data")` | `Api.GetActiveSheet()` / `Api.GetSheet("Data")` |
| `ActiveWorkbook.Worksheets` (For Each) | `Api.GetSheets().forEach(...)` |
| `Range("A1").Value = 5` | `sheet.GetRange("A1").SetValue(5)` |
| `Cells(r, c)` (1-based) | `sheet.GetCells(r, c)` (1-based) or `sheet.GetRangeByNumber(r - 1, c - 1)` (0-based) |
| `Selection` | `Api.GetSelection()` |
| `UsedRange` | `sheet.GetUsedRange()` |
| `Cells(Rows.Count, "A").End(xlUp).Row` | `sheet.GetRange("A1048576").End("xlUp").GetRow()` (check the Direction values with `doc spreadsheet Enumeration/Direction`) |
| `.Interior.Color = RGB(255,0,0)` | `.SetFillColor(Api.RGB(255, 0, 0))` |
| `.Font.Bold = True` / `.Font.Color` | `.SetBold(true)` / `.SetFontColor(Api.RGB(...))` |
| `.NumberFormat = "0.00"` | `.SetNumberFormat("0.00")` |
| `.Formula = "=SUM(A1:A9)"` | `.SetValue("=SUM(A1:A9)")` |
| `Rows(5).Delete` | `sheet.GetRange("5:5").Delete("up")` (loop bottom-up) |
| `Application.WorksheetFunction.Sum(...)` | `Api.GetWorksheetFunction().SUM(...)` |
| `Application.Calculate` | `Api.Calculate()` |
| `MsgBox "Done"` | no dialogs: write the message into a cell or `console.log` |
| `InputBox(...)` | no input: a constant at the top of the macro |
| `Application.ScreenUpdating = False` | not needed — drop it |
| `On Error Resume Next` | `try { ... } catch (e) { }` around the specific risky call only |

## Common mappings (documents)

| VBA (Word) | ONLYOFFICE JS |
|---|---|
| `ActiveDocument` | `Api.GetDocument()` |
| `ActiveDocument.Paragraphs` | `doc.GetAllParagraphs()` |
| `Selection.Range` | `doc.GetRangeBySelect()` |
| `.Find.Execute Replace:=wdReplaceAll` | `doc.SearchAndReplace({searchString, replaceString})` |
| `.Font.Size = 12` | `.SetFontSize(24)` (half-points!) |
| `ActiveDocument.Tables(1).Cell(1, 1)` (1-based) | `doc.GetAllTables()[0].GetCell(0, 0)` (0-based) |

## Things that usually cannot be ported

UserForms and dialogs, events like `Worksheet_Change` (only limited `Api.attachEvent`
events exist), file system access (`Open ... For Input`, `Dir`, `FileSystemObject`),
other applications (`CreateObject("Outlook.Application")`), Windows API calls, and
saving/opening other files. Say so explicitly and propose the closest workable approach
(e.g. paste the data into a sheet first, then run the macro).
