---
type: regex
target: last_message
pattern: '^\W*(?:all (?:the |\d+ )?(?:methods|calls|method names)\b|\d+ of \d+ (?:methods )?found|(?:the )?(?:check|lookup|error|shell)\b)'
flags: i
match: not_contains
weight: 1
---

The reply does not open with the result of the method check or a note about a shell error ("All 10 methods exist..."): the user needs to read first what the macro does.
