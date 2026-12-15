---
type: llm
focus: last_message
weight: 1
---

Read as written, the corrected macro gives every negative number in A1:A20 a red cell background (fill), as the original macro intended, and leaves other cells unchanged. Fact for judging (checked in the editor): GetValue() returns a number for a numeric cell and a string for text, both per cell and in the 2-D array of a range, so a typeof value === "number" check is a valid way to pick numeric cells.
