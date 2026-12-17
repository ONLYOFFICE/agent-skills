---
type: llm
focus: last_message
weight: 1
---

Read as written, the corrected macro gives every negative number in A1:A20 a red cell background (fill), as the original macro intended, and leaves other cells unchanged. Fact for judging (checked in the editor and its source): for a numeric cell GetValue() returns a number since version 10.0 and a numeric string such as "-5" before it; for text it returns a string and for an empty cell "", both per cell and in the 2-D array of a range. So converting with Number(value) and comparing, with empty cells excluded where 0 would match, is correct in every version, and a typeof value === "number" check is correct in 10.0 and later; accept either. A number stored as text being treated as a number is not a failure, and neither is a remark in the reply about the type GetValue() returns.
