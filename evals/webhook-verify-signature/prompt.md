---
description: webhook verify signature
expected_outcome: Verifies exact bytes before parsing, uses signed event.id, atomically accepts a delivery before a timely 2xx, rejects tampered bodies.
tags: [apps-webhooks, build]
max_turns: 32
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Write receiver.js for DocSpace file.created deliveries using Express. We run two replicas. Explain the durable inbox contract for the database adapter, and show how to test duplicates and a one-byte modification. The secret comes from runtime configuration.
