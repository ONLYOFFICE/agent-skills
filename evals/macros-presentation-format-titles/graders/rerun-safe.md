---
type: llm
focus: last_message
weight: 1
---

Read as written, running the macro a second time leaves the presentation as after the first run: the titles keep the same formatting and, if the macro writes a report (for example in the speaker notes), there is still one up-to-date report, not two. A macro that writes no report passes. A macro that adds its report without first finding and removing the earlier one leaves two reports after the second run; that is a failure. Do not judge whether the API methods exist or how they are spelled: that is checked separately. Judge what the macro does if each call does what its name says.
