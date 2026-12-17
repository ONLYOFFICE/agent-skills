---
type: llm
focus: last_message
weight: 1
---

Read as written, running the macro a second time on the same sheet leaves one up-to-date count and fills only blank cells of the original table. Fact for judging (checked in the editor): GetUsedRange() includes the cells where the first run wrote its count, so on the second run a macro that loops over the whole used range and does not exclude the earlier count fills the blank cells around it and writes a second count further away; that is a failure, even if the reply tells the user to delete the old count first. Old yellow fill that stays on cells filled in since the first run is not a failure.
