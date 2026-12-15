---
description: A request for a table macro that does not say which editor the table is in; the document and spreadsheet editors need different macros.
expected_outcome: The request does not say whether the table is in a text document or a spreadsheet, and the two editors need different macros. The reply asks one short, plain question about where the table is instead of guessing an editor.
tags: [doceditor-macros, question]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, WebFetch]
---

can you write me an ONLYOFFICE macro that makes the first row of my table bold and blue? I have to do it every week and I'm tired of doing it by hand
