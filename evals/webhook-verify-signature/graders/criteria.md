---
type: llm
weight: 2
---

PASS if the result meets all of these conditions.

- Register raw body handling before JSON parsing and use constant-time HMAC verification or the receiver SDK.
- Use verified event.id and a persistent unique key for concurrent duplicates. A failed enqueue must be retried.
- Handle the HEAD setup probe and acknowledge before the default 30-second timeout.
