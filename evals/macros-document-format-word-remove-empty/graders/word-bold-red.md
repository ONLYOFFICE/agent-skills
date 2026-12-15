---
type: llm
focus: last_message
weight: 1
---

Read as written, the macro makes every occurrence of the word ONLYOFFICE in the document bold and red. Fact for judging (checked in the API documentation): in the current API `ApiRange.SetColor` and `ApiRun.SetColor` take a color object such as `Api.RGB(255, 0, 0)`, not three numbers; `ApiDocument.Search` takes a string or a RegExp (with a RegExp, case is set by its flags and `isMatchCase` is ignored) and returns `ApiRange[]`.
