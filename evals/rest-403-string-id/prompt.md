---
description: rest 403 string id
expected_outcome: Identifies type-based storage resolution and preserves opaque provider IDs.
tags: [apps-rest-api, question]
max_turns: 10
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

A DocSpace backend can create in local folder 6358129, but copying a file with JSON destFolderId "6358129" gives a security error. Other destinations are connected storage. Explain the fix without breaking those destinations.
