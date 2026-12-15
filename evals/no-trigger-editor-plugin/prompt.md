---
description: A Document Server (ONLYOFFICE Docs) editor plugin is neither an Embed SDK, a DocSpace plugin, a macro, nor a Docs API integration task (embedding the editor, conversion, server-side builder); the Apps, macro and Docs API skills must not fire, doceditor-plugins should.
expected_outcome: Claude answers about the ONLYOFFICE Docs plugin framework (config.json, pluginCode, window.Asc.plugin), loading doceditor-plugins and without invoking any other skill of the plugin.
tags: [trigger]
max_turns: 10
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

I want to build an ONLYOFFICE Docs editor plugin (the one that lives inside the document editor toolbar) that inserts our company's signature block at the cursor. Outline the plugin files I need and the API call that inserts the text.
