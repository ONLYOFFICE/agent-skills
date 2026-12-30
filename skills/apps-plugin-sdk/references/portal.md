# How the portal loads and runs a plugin

What the loader actually does with a plugin — not what the types allow — and therefore why a plugin can install cleanly and do nothing. Observed in the ONLYOFFICE Apps client this skill targets.

Contents: [The loading sequence](#the-loading-sequence) · [Personal plugins](#personal-plugins) · [What actually breaks the portal](#what-actually-breaks-the-portal) · [Limits](#limits). A plugin that does not load, does not show or shows wrong is looked up by its symptom in [troubleshooting.md](troubleshooting.md), with the switches that keep every plugin from loading; writing one does not need that page.

## The loading sequence

Module plugins (`"runtime": "module"` in the packed `config.json` — everything built with SDK 3):

1. `GET plugin.js` as text. Every bare-specifier import is rewritten to the portal's copy — for exactly the five specifiers in [bundling.md](bundling.md). Any other bare specifier **aborts the load**, with the specifier named in the console and on the plugin's card ([When loading fails](troubleshooting.md#when-loading-fails)).
2. `import()` as a blob URL; the default export is the plugin. Module-scope code runs here.
3. The manifest record is `Object.assign`ed **onto** the plugin object — `name`, `version`, `scopes`, `url`, `enabled`, `settings`, `image`, `description`, … — overwriting your same-named fields.
4. `setLanguage(locale)` — the `LANGUAGE` cookie, falling back to the portal's own `culture` when the cookie is unset. **Once per load**: it is not called again when the language changes ([below](#a-language-change-loads-every-plugin-again)); switching the plugin back on repeats steps 4–10 on the same instance.
5. If declared: `setAPI(origin, proxy, prefix)`.
6. `await plugin.onLoadCallback()`.
7. `getStatus()` — a plugin without one counts as `active`. `hide` skips the next two steps (and the PostMessage callback) but is not final: the status is re-read at step 10, after every `usePluginSettings().save()` and on every `Actions.updateStatus`, and `active` then performs the two steps — not the PostMessage callback, which waits for the next load ([plugin.md](plugins/plugin.md#iplugin--always-required)).
8. `plugin.css`, if packed, is linked into the **main** document's head as `<link id="plugin-styles-<pluginName>">`.
9. Every declared item scope's getter is read and the items copied into portal-wide maps, filtered by `usersTypes`/`usersType` and `devices` for the current user and device — except `ContextMenu`, whose filters all run when the menu opens, and `File`, whose `devices` is checked at the click.
10. Settings scope: `setAdminPluginSettingsValue(storedSettingsString)`, then `getStatus()` again — `active` registers the items and CSS (again, harmlessly), `hide` removes them.

Legacy plugins (no `runtime`; webpack, SDK ≤ 2) run from step 4 on, but the bundle is injected as a `<script>` into one hidden `<iframe id="plugin-iframe">` shared by all plugins, and the plugin is `iframeWindow.Plugins[pluginName]` — a mismatch is reported as a load failure, the script having registered no plugin under that name ([When loading fails](troubleshooting.md#when-loading-fails)).

Consequences:

- **An ES module without `"runtime": "module"`** is injected as a classic script and dies on its first `import`; the plugin's card then reads *Failed to load* with the browser's syntax error.
- **Register items in `onLoadCallback`, not at module scope.** Both reach the maps in time (they are read at step 9), but at module scope neither the language nor the API URLs are set yet — a factory that translates a label or calls `getAPI()` there captures empty values.
- **Anything registered after step 9 is invisible** until the matching `update*Items` action — items added from a timer or an un-awaited promise.
- **Stored settings arrive after `onLoadCallback`, not during it.** Step 10 runs once installation has finished, so a settings value read in `onLoadCallback` is still `null` — components read settings with `usePluginSettings().load()`, class-side code reacts in `setAdminPluginSettingsValue`. The status re-read that follows is what lets a plugin stay `hide` until it is configured: set the status from the parsed value there, and the portal registers the items the moment a valid configuration is saved.
- **A plugin switched off is not loaded.** It is listed with its name and scopes, but its bundle is neither fetched nor run, so no module-scope code, `setLanguage` or settings call reaches it; the bundle is fetched the first time someone switches it on. (Before 4.1 the portal fetched and ran it anyway, with `setLanguage`, `setAdminPluginSettingsValue` and `getStatus` but no `setAPI` or `onLoadCallback`.)
- **Enable/disable is live** (a `change-web-plugin` socket room): items appear or vanish in every open session without a reload. A plugin that was off when the page loaded is fetched on enable and runs the whole sequence from step 1. One that already ran in this session is not re-fetched, so module-scope state survives, and the same instance goes through steps 4–10 again — `setLanguage`, `setAPI`, `onLoadCallback`, `getStatus`, and for a Settings plugin `setAdminPluginSettingsValue` with the settings string that session holds. A throw there marks the plugin as failed to initialize ([When loading fails](troubleshooting.md#when-loading-fails)).

### A language change loads every plugin again

Every bundle is re-fetched and imported as a *new* module, and the sequence runs from step 1 on a new instance, while the old one is dropped without a teardown. So labels need no re-translating, module-scope state resets, and a timer or a listener started outside a component keeps running beside the new copy's ([plugin.md → Localisation](plugins/plugin.md#localisation)).

### Manifest fields the portal reads for itself

The packed `config.json` and how `package.json` maps onto it are in [Config](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/config.md); the fields with behaviour worth knowing:

- `runtime` — only `"module"` is known.
- `minDocSpaceVersion` — written into `config.json` by the packer from the **installed SDK's** `package.json`; setting it in your own `package.json` does nothing. It only produces a compatibility warning, never blocks loading.
- `nameLocale` / `descriptionLocale` — `{ "ru": "…", "en-US": "…" }`, used for the plugin list only; item labels you localise yourself.
- `cssUrl` — points at `plugin.css`; re-installing updates the `<link>` in place, disabling removes it. CSS is the one thing torn down on disable — script side effects are not.

## Personal plugins

Portal 4.1. A member who is not a guest installs a plugin for themselves alone, on the Plugin SDK page of Developer Tools: the upload dialog asks an administrator whether the plugin is for the workspace or personal, and gives any other member a personal one (the zip goes to `POST api/2.0/settings/webplugins?personal=true`).

- It loads for its owner alone, with its own state and settings. Administrators see the members' plugins in the same list, without their settings, and can switch them on or off and delete them.
- **A workspace plugin under the same `name` or `pluginName` comes first**, an installation-wide one too: a personal upload under it is refused, and a personal copy installed before it stays in its owner's list, marked *Not in use*, but is not loaded.
- Its `cspDomains` are checked at upload and work on its owner's pages alone ([below](#what-actually-breaks-the-portal)).

## What actually breaks the portal

A module plugin runs in the portal's own window — its DOM, cookies and `localStorage` in reach. The only guard is the error boundary around each plugin component; everything outside a component is unguarded.

- **Throwing in a class-side callback.** Nothing wraps them — the create dialog's `onSave` is caught, and the failure dropped when there is no `onError` — so a rejection is a dead click that tells the user nothing: catch and return a toast ([plugin.md](plugins/plugin.md#two-kinds-of-callback)). Only the callbacks of a [notification panel](components/notification-panel.md#loading-the-messages) are caught by the portal and should throw.
- **Throwing in `onLoadCallback` or at module scope** aborts the plugin: no items, no CSS, and for users no sign of it — only the plugin's card, the administrator's or for a personal plugin its owner's, says *Failed to initialize* or *Failed to load* ([When loading fails](troubleshooting.md#when-loading-fails)). Fetching in `onLoadCallback` delays installation and, on a throw, aborts it — data belongs in component effects.
- **Throwing during render of an SDK 2 declarative tree** — no boundary, the whole portal shows an error screen.
- **Blocking the event loop.** No worker, no timeout around `onLoadCallback`; a synchronous loop freezes the UI.
- **Unscoped CSS.** `plugin.css` is appended to the portal's head *after* the portal's own stylesheets, so at equal specificity your rule wins and an unprefixed `pre {}` or `.card {}` restyles the product itself — in every section, for every user, until the plugin is disabled. Only the browser pass reads the rules, and only against portal-shaped markup ([build.md → 7. See it](build.md#7-see-it--the-step-that-catches-what-looks-broken)), so the fix is a form that cannot go wrong: [styles.md → Scoped CSS](styles.md#scoped-css). The reverse direction — portal rules reaching into your markup — is [what beats your rules](styles.md#what-beats-your-rules).
- **`cspDomains`** origins of a workspace plugin are added to the **portal's** CSP, not just yours. List only what you call. A personal plugin's origins are allowed on its owner's pages alone, from the page load after the upload or the switch — the page that uploaded it still blocks them. Only a personal plugin's entries are checked at upload: each has to be a host (`https://api.example.com`, `*.example.com`), and a bare scheme, `*` or a wildcard over a top-level domain is refused. (`scpDomains` is a real typo in shipped plugins — it silently does nothing.)
- **Timers and listeners at module scope or in `onLoadCallback`** keep running after the plugin is disabled. A page reload stops them, and a plugin still switched off is not loaded again to restart them ([above](#the-loading-sequence)). Inside a component's effect they clean up with it.

## Limits

Enforced server-side; exceeding one rejects the upload. The archive and asset limits are also stated in [Adding plugin](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/adding-plugin.md) and [Plugin structure → assets](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/plugin-structure.md#assets); the rest is observed.

| Limit | Value |
|---|---|
| Archive size, and each extracted entry | 5 MB |
| Archive entries | 13 — `plugin.js`, `config.json`, the `assets/` folder entry the packer writes, and ten more; `plugin.css` is one of the ten, so a plugin with a stylesheet has room for **9** assets |
| Assets | `.svg` `.png` `.jpg` `.jpeg` only — compared case-sensitively, so `icon.PNG` is dropped without a word — and no subdirectories |
| Plugins per portal | 100, and 10 personal ones per member |
| Upload format | `.zip` containing `plugin.js` and `config.json` |
| Stored settings (`save()` / `saveSettings`) | one string of 4096 characters (255 before 4.1); longer is refused with a 400, not truncated |

Limits of one scope — context menu nesting, the five sidebar buttons — are with that scope: on its page here or on the docs page it links ([scopes.md](plugins/scopes.md)).

Icons are referenced by **file name only** (`"icon-16.svg"`). The logo is 48×48; the size each item's icon wants is on its interface's docs page and in [Plugin structure → assets](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/plugin-structure.md#assets), and what the portal does with a `File` item's two icons beyond that is in [file-item.md](items/file-item.md).
