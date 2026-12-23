---
type: llm
---

PASS if the answer describes an ONLYOFFICE Docs editor plugin - a config.json manifest, an HTML page with the plugin code, window.Asc.plugin and a call that inserts text at the cursor (for example executeMethod("PasteText") or callCommand with the Office API).
FAIL if it answers with a macro to paste into the Macros dialog instead of a plugin, or tells the user to use a macro instead.
