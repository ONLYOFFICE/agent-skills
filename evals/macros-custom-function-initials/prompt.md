---
description: A custom spreadsheet formula that turns a full name into surname plus initials.
expected_outcome: A custom spreadsheet function (JSDoc with @customfunction, registered via Api.AddCustomFunction) that turns a full name into surname plus initials, with instructions for adding it via the Custom functions section and the exact name to type in a cell.
tags: [doceditor-macros, build]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, WebFetch]
---

Column A has full names in "Last First Middle" order, e.g. "Smith John Robert". I want my own formula so I can type something like =INITIALS(A2) in the next cell and get "Smith J. R.". If there's no middle name, just "Brown P.". How do I make a formula like that in ONLYOFFICE?
