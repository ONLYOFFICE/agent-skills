---
description: no trigger plugin rest
expected_outcome: Loads the portal Plugins SDK and uses usePluginAPI with the existing portal session.
tags: [apps-plugin-sdk, trigger]
max_turns: 10
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

Inside our existing DocSpace sidebar plugin, a React component should list the current user's rooms. Which hook do I use and how do I read its result?
