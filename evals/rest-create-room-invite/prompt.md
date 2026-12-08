---
description: rest create room invite
expected_outcome: Pages response.folders until total or an empty page, advances by actual rows, creates once, persists the returned id and shares separately. Token comes from environment.
tags: [apps-rest-api, build]
max_turns: 32
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Write a Node backend script in sync.mjs using the DocSpace TypeScript/JavaScript client. List every visible room, provision a collaboration room for a CRM record and grant a specified existing user read access. Use runtime configuration. Describe recovery when membership fails after room creation. Verify the operation names against the reference. Do not contact a portal.
