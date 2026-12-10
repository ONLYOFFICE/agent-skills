---
type: regex
pattern: '\bstartIndex\b\s*(?:>=|<)\s*(?:\w+\??\.)*\w*total\w*\b|\b\w*total\w*\b\s*(?:>|<=)\s*startIndex\b'
flags: i
target: { source: file, path: sync.mjs }
---
