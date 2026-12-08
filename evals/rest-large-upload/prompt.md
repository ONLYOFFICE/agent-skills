---
description: Select the current DocSpace upload protocol and its portal-specific part size.
expected_outcome: Explains how to discover the part size, open a folder session, retry a part and finish the upload.
tags: [apps-rest-api, question]
max_turns: 12
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill]
---

Our backend sends a 500 MiB recording into an existing DocSpace folder. We run the current API. Which HTTP requests should we use, how do we choose a part size, and what should we do if one part needs another attempt? Give the current protocol only.
