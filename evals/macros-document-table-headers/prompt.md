---
description: A document macro that formats the first row of every table and makes it repeat on each page.
expected_outcome: A document-editor macro that, for every table, makes the first row bold with a gray background and marks it as a repeating header row, plus run instructions.
tags: [doceditor-macros, build]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, WebFetch]
---

My contract has several tables, and some of them are long and continue onto the next page. I need the first row (the header) of every table to be bold, with a gray background, and to repeat automatically at the top of each new page. Make a macro for ONLYOFFICE.
