---
description: A request for an ONLYOFFICE Docs editor plugin (config.json, window.Asc.plugin) that inserts text from a toolbar button; a macro could also insert text, but the user asks for a plugin, so doceditor-macros must not fire.
expected_outcome: Claude answers about the editor plugin framework (config.json, index.html with the plugin code, window.Asc.plugin and a text-insertion call) without invoking doceditor-macros.
tags: [trigger]
max_turns: 10
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

I want to build an ONLYOFFICE Docs editor plugin with its own toolbar button that inserts today's date and our company name at the cursor. I know it needs a config.json and code that uses window.Asc.plugin. Outline the plugin files and the call that inserts the text.
