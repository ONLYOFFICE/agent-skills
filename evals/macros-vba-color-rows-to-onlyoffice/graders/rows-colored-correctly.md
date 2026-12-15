---
type: llm
focus: last_message
weight: 1
---

Read as written, the macro fills columns A:G with RGB(198, 239, 206) in exactly the rows from 2 to the last filled row of column D whose D value is greater than 20. Fact for judging (checked in the editor): GetValue() returns a number for a numeric cell and a string for text, both per cell and in the 2-D array of a range, so a typeof value === "number" check is a valid way to pick numeric cells.
