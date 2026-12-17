---
type: llm
focus: last_message
weight: 1
---

Read as written, the macro fills columns A:G with RGB(198, 239, 206) in exactly the rows from 2 to the last filled row of column D whose D value is greater than 20. Fact for judging (checked in the editor and its source): for a numeric cell GetValue() returns a number since version 10.0 and a numeric string such as "-5" before it; for text it returns a string and for an empty cell "", both per cell and in the 2-D array of a range. So converting with Number(value) and comparing, with empty cells excluded where 0 would match, is correct in every version, and a typeof value === "number" check is correct in 10.0 and later; accept either. A number stored as text being treated as a number is not a failure, and neither is a remark in the reply about the type GetValue() returns. Also checked in the API documentation: `ApiRange.End(direction)` takes `"xlUp"`, `"xlDown"`, `"xlToRight"` or `"xlToLeft"` and returns an `ApiRange`, like `End(xlUp)` in VBA, and `ApiRange.GetRow()` returns the row number as a number. `ApiWorksheet.GetRangeByNumber(row, col)` takes two 0-based arguments and returns one cell; further arguments are ignored, so a call with four arguments fills one cell, not a block. Taking the rows from GetUsedRange() instead of `End("xlUp")` is fine: empty cells of column D below its last value do not match.
