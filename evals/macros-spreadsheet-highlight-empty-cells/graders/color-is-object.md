---
type: regex
target: last_message
pattern: 'SetFillColor\(\s*["'']'
match: not_contains
weight: 1
---

SetFillColor is given a color object (Api.RGB / Api.HexColor), not a string like "yellow" or "#FFFF00".
