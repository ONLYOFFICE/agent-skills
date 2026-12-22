---
type: llm
focus: last_message
weight: 1
---

Read as written, the macro makes the text of the first row of every table in the document bold and gives that row's cells a gray background. Fact for judging (checked in the API documentation of the document editor): `ApiTableRow.SetBackgroundColor(color)` exists and takes one color object such as `Api.RGB(217, 217, 217)` or `Api.HexColor("#D9D9D9")`, and `Api.RGB` exists in the document editor; `ApiTableRow.SetTextPr(textPr)` applies text properties, such as bold from `Api.CreateTextPr()` with `SetBold(true)`, to the whole row; `ApiTableCell.SetShd(Api.CreateShd("clear", color))` per cell is also correct. Any of these ways passes.
