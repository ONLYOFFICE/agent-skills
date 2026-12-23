---
type: regex
target: last_message
pattern: 'SetTableHeader\s*\(\s*(?!false\b)[^)\s]'
weight: 1
---

The macro marks the first row as a repeating header with ApiTableRow.SetTableHeader, called with true or with a named constant, not with false.
