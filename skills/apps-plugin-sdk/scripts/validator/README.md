# validator/

The passes behind [`../validate-plugin.mjs`](../validate-plugin.mjs). Nothing here is run directly. In the order they run:

| File | What it checks |
|---|---|
| [`plugin-project.mjs`](plugin-project.mjs) | nothing — reads the project and reports facts: manifest, assets, source text (comments stripped), build config, whether a build exists, which SDK is installed (from the audited project, not this repository) |
| [`project-checks.mjs`](project-checks.mjs) | the project as written: manifest, assets, sources (default export, deprecated SDK 2 forms, locale tables keyed by a tag `PluginLocale` does not have, how a stylesheet is imported and hashed — never the CSS itself), the `external` list in `vite.config` |
| [`archive-checks.mjs`](archive-checks.mjs) | `dist/plugin.js` imports and bundled-React markers, a code-split build (chunk files beside `plugin.js`, a relative `import()` in it — the packer ships `plugin.js` alone and a blob-URL module cannot resolve a chunk), the packed archive and its `config.json`, whether that archive is older than the sources it was packed from, drift from the installed SDK |
| [`runtime-checks.mjs`](runtime-checks.mjs) | the bundle imported as the portal imports it: `onLoadCallback`, the maps, the settings page, and with `--invoke` the class-side callbacks. Collects every component it finds as a *surface* for the pass below |
| [`shapes.mjs`](shapes.mjs) | the values that came out: items, components, returned messages, modals, the media viewer, notification cards |
| [`render-checks.mjs`](render-checks.mjs) | each collected surface rendered once with the runtime it really gets — `useCurrentFile()` null on a page, in settings and in a click-opened dialog; a file in an info panel tab or the media viewer; a person or a group in a widget for Contacts. A throw is the portal's blank surface. `renderToStaticMarkup` from the project's own react-dom under the SDK's own `withPluginRuntime`; no DOM, so **effects do not run** |

The browser half lives beside this directory, in [`../preview/`](../preview/), behind [`../preview-plugin.mjs`](../preview-plugin.mjs): the same project, mounted in Chromium against the real UI kit, where a stylesheet has run and every box has a size. It shares `findings.mjs`, `plugin-project.mjs` and [`../contacts.mjs`](../contacts.mjs) (the person and the group a plugin gets in Contacts) with the passes above and nothing else — its finding codes are all prefixed `preview-`.

[`sandbox.mjs`](sandbox.mjs) rewrites the bundle's host-provided imports — as the portal does — to the react and SDK the *project* installed and the UI kit to the Proxy stand-in in [`stubs/`](stubs/) (every export a component, every enum member its own name), then imports it under a fake browser. Without `node_modules` the runtime pass is skipped with a warning. [`findings.mjs`](findings.mjs) defines a finding: `ERROR` — the portal will not do what the plugin intends, fails the run; `WARN` — probably works, or the gap is this tool's (an unstubbed browser API, a newer SDK, a deprecated form that still renders); `INFO` — context.

Finding codes and the key phrases of their messages are what [`../test-validator.mjs`](../test-validator.mjs) asserts on; renaming a code or rewording a message can break it.
