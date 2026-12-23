---
description: An Excel VBA macro to port to an ONLYOFFICE spreadsheet macro, including the MsgBox at the end.
expected_outcome: A JavaScript ONLYOFFICE spreadsheet macro equivalent to the VBA - rows 2..last where column D > 20 get A:G filled RGB(198,239,206); the count is reported without MsgBox; explains the MsgBox replacement and how to run.
tags: [doceditor-macros, build]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, WebFetch]
---

Here's a macro from Excel, I need it to work in ONLYOFFICE:

Sub ColorRows()
    Dim i As Long, cnt As Long, lastRow As Long
    lastRow = Cells(Rows.Count, "D").End(xlUp).Row
    For i = 2 To lastRow
        If Cells(i, 4).Value > 20 Then
            Range("A" & i & ":G" & i).Interior.Color = RGB(198, 239, 206)
            cnt = cnt + 1
        End If
    Next i
    MsgBox "Rows highlighted: " & cnt
End Sub
