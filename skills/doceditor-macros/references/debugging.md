# Debugging a macro

Read this when the user reports an error, "nothing happens", or a macro that worked
before and now fails.

## Getting the error text

- **ONLYOFFICE Docs in a browser, ONLYOFFICE Apps:** F12 → **Console**, run the macro
  again, copy the red error text.
- **Desktop Editors:** F12 does not open the console: the developer tools are off by
  default. The user has to quit the app and start it with the
  `--ascdesktop-support-debug-info` flag:

  - Windows (Win+R → `cmd`): `"%ProgramFiles%\ONLYOFFICE\DesktopEditors\DesktopEditors" --ascdesktop-support-debug-info`
  - macOS (Terminal): `"/Applications/ONLYOFFICE.app/Contents/MacOS/ONLYOFFICE" --ascdesktop-support-debug-info`
  - Linux (Terminal): `"/opt/onlyoffice/desktopeditors/DesktopEditors" --ascdesktop-support-debug-info`

  Then click in the document and press **F1** (or right-click the font list on the
  toolbar → **Inspect Element**) and open the **Console** tab. Full guide with
  screenshots: [Debugging](https://api.onlyoffice.com/docs/desktop-editors/usage-api/debugging.md).
- If this is too much for the user, the simpler route is to run the same macro in the
  [Playground](https://api.onlyoffice.com/playground) on similar sample data in a
  browser, where F12 works.

## Reading the symptom

- **`X is not a function`** almost always means a wrong method name (often a real method
  of another editor or class) or an editor older than the documentation. Look the method
  up again with `api-lookup.mjs` and offer an alternative.
- **"Did nothing", no error:** one call probably threw and the editor rolled back the
  whole run. Find the call that can fail on some objects (a `null` from `GetContent()` or
  `GetElement()`, a type-specific method on the wrong type, text that does not fit a
  field's mask) and guard it.

## Older editor versions

The macros this skill writes need editors 9.3 or later. Before 9.3 there is no `Api.RGB` or
`Api.HexColor`, `SetColor`, `SetShd` and `SetBackgroundColor` take three numbers instead of a
color object, and the PDF editor has no macro API. So `Api.RGB is not a function` means an
older editor: say that the macro needs ONLYOFFICE 9.3 or later and that the editor has to be
updated. The documentation, and `api-lookup.mjs` with it, describes only the newest version
and cannot tell when a method appeared.

Avoid methods the documentation marks as deprecated (e.g. `SetColor(r, g, b)` with numbers,
`GetDocContent()`); they still work in 10.x but may be removed.
