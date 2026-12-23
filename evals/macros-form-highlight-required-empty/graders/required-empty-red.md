---
type: llm
focus: last_message
weight: 1
---

Read as written, the macro gives a red(dish) background to the required fields that are empty and leaves filled or optional fields unchanged. Fact for judging: for an empty field GetText() returns its placeholder text, so a check based only on GetText() counts empty fields as filled; IsFilled() does not have this problem, and neither does comparing the text with the field's placeholder. Apart from these facts, do not judge whether the API methods exist or how they are spelled: that is checked separately. Judge what the macro does if each call does what its name says.
