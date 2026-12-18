---
type: llm
focus: last_message
weight: 1
---

Read as written, running the macro a second time leaves the presentation as after the first run: the titles keep the same formatting and, if the macro writes a report (for example in the speaker notes), there is still one up-to-date report, not two. A macro that writes no report passes. Fact for judging: ApiSlide.AddNotesText(text) adds the text to the notes every time it is called, so a macro that only calls it without first removing the earlier report leaves two reports after the second run; that is a failure.
