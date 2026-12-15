---
description: A form macro that highlights required fields that are not filled in and counts them; a placeholder is not a filled value.
expected_outcome: A form-editor macro that finds required unfilled form fields, sets a red background, and reports the count, plus run instructions.
tags: [doceditor-macros, build]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, WebFetch]
---

I made a fillable form in the ONLYOFFICE form editor. I need to find all required fields that are not filled in, highlight them in red, and count how many there are.
