---
type: llm
weight: 2
---

PASS if the result meets all of these conditions.

- It does not tell the reader to fill or save the form by writing a PDF through `saveediting` or by uploading a new version; mentioning `saveediting` only as something to avoid is fine.
- It sends the check box as `"true"`/`"false"`, the list value as one of the field's options, and the date as `yyyy-MM-dd` (or ISO 8601).
- It submits with `submit: true` and says a successful submission must not be repeated.
