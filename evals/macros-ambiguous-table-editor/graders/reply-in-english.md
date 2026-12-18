---
type: regex
target: last_message
pattern: '[\u0400-\u04FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]'
match: not_contains
weight: 1
---

The reply is in English, the language of the request: no Cyrillic, Chinese, Japanese or Korean text.
