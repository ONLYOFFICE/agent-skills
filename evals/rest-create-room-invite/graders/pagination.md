---
type: regex
pattern: '\bstartIndex\b\s*(?:>=|<)\s*(?:\w+\??\.)*total\b|\btotal\b\s*(?:>|<=)\s*startIndex\b'
target: { source: file, path: sync.mjs }
---
