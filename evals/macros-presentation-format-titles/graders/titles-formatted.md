---
type: llm
focus: last_message
weight: 1
---

Read as written, the macro sets the text of the title placeholders on every slide to Arial, 32 pt (the API takes half-points, so 64) and a dark blue color. Fact for judging (checked in the API documentation): in the current API `ApiParagraph.SetColor` and `ApiRun.SetColor` take a color object such as `Api.RGB(0, 32, 96)` or `Api.HexColor("#002060")`, not three numbers; `ApiShape.GetPlaceholder()` returns an `ApiPlaceholder` or null, and `ApiPlaceholder.GetType()` returns a `PlaceholderType` string, where slide titles are `"title"` and title-slide titles are `"ctrTitle"`.
