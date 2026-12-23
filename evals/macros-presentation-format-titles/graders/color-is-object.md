---
type: regex
target: last_message
pattern: 'SetColor\(\s*(?:\d|["'']|[\w.]+\s*,\s*[\w.]+\s*,)'
match: not_contains
weight: 1
---

SetColor is given a color object (Api.RGB / Api.HexColor), not three numbers or a string like "red".
