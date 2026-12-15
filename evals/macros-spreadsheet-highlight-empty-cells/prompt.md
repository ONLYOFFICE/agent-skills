---
description: A spreadsheet macro that fills empty cells of the data area yellow and writes the count into the sheet.
expected_outcome: A spreadsheet macro that finds empty cells inside the used data area, fills them yellow, writes the count into the sheet, plus plain run instructions.
tags: [doceditor-macros, build]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, WebFetch]
---

There are some empty cells in my data table. I'd like to highlight them in yellow with one click and write somewhere how many there were. How do I do this in ONLYOFFICE?
