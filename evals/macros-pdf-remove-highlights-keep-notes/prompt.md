---
description: A PDF macro that deletes highlight annotations, keeps sticky notes and shows how many highlights were removed.
expected_outcome: A PDF-editor macro that deletes every highlight annotation on every page, keeps text-note annotations, and reports how many highlights were removed, plus run instructions.
tags: [doceditor-macros, build]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, WebFetch]
---

Someone sent me a PDF with edits. The reviewer made a ton of marker highlights all over the file and also left some sticky-note comments. I don't need the highlights anymore, but I want to keep the notes. Can I do this with a macro in the ONLYOFFICE PDF editor so I don't have to delete each one by hand? And I'd like to see how many highlights were removed.
