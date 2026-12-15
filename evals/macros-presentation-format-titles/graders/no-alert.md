---
type: regex
target: last_message
pattern: '\balert\s*\(\s*[^)\s]'
match: not_contains
weight: 1
---

The reply does not use alert(), which is not available in ONLYOFFICE macros (strict mode, no window).
