---
description: A document macro that formats every occurrence of a word and deletes empty paragraphs.
expected_outcome: A document-editor macro that bolds and colors red every occurrence of ONLYOFFICE and deletes empty paragraphs, plus run instructions.
tags: [doceditor-macros, build]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, WebFetch]
---

I need a macro for an ONLYOFFICE document: find every occurrence of the word ONLYOFFICE, make them bold and red, and delete the empty paragraphs.
