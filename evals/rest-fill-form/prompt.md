---
description: Fill a DocSpace PDF form from CRM data through the REST API.
expected_outcome: Lists the form fields first, fills them with typed string values, submits, and polls the operation; never writes the PDF through saveediting.
tags: [apps-rest-api, question]
max_turns: 12
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill]
---

Our CRM has to fill a leave request PDF form stored in a DocSpace form filling room, one per employee, from the employee's record: name, start date, leave type from a list, and an "approved" check box, then submit it. The portal runs 4.1. Which HTTP requests do we send, in what order, and in what shape are the values? How do we know the form was submitted?
