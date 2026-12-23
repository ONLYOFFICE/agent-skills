---
description: A macro from the internet fails with "SetBackgroundColor is not a function"; the user asks what is wrong and how to fix it.
expected_outcome: Explains in plain words that SetBackgroundColor does not exist on a spreadsheet range, and gives a corrected complete macro that fills negative cells red with SetFillColor and a color object (Api.RGB / Api.HexColor), plus how to run it.
tags: [doceditor-macros, question]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, WebFetch]
---

I found this macro online to color negative numbers in red in my ONLYOFFICE spreadsheet. When I press Run nothing happens. My colleague opened the console and it says:

Uncaught TypeError: cell.SetBackgroundColor is not a function

(function () {
  var sheet = Api.GetActiveSheet();
  var range = sheet.GetRange("A1:A20");
  range.ForEach(function (cell) {
    if (cell.GetValue() < 0) {
      cell.SetBackgroundColor("red");
    }
  });
})();

What's wrong and how do I fix it?
