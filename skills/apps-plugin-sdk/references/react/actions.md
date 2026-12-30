# Actions

A class-side callback returns an [`IMessage`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/utils.md#imessage) — `{ actions: [Actions.x, …], <payload field> }` — and the host does nothing for an action whose payload field is missing; which field each member reads is on [`Actions`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/enums/Actions.md). A component calls the same operations as functions on [`usePluginActions()`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/react/actions.md), with the payload as the argument.

Contents: [The actions](#the-actions) · [Surfaces the portal draws](#surfaces-the-portal-draws) · [Paths `navigate` takes](#paths-navigate-takes) · [Changing an item from a component](#changing-an-item-from-a-component) · [Which actions work from which callback](#which-actions-work-from-which-callback)

## The actions

What those pages do not say:

- **`showToast`** — `type` from `ToastType`; `title` is the toast **body** — the heading is the portal's word for the type. Top-right, 5 s, `withCross`/`timeout` are ignored.
- **`showModal`** — one dialog at a time; a second call replaces the first. It and the other surfaces the portal draws each have a page, [below](#surfaces-the-portal-draws).
- **`showNotificationCard`** (portal 4.1) — a card in the corner with up to two buttons that waits for an answer: a call, an approval ([notification-card.md](../components/notification-card.md)). One card per plugin; `closeNotificationCard` takes it back by its `id`.
- **`navigate`** — an absolute portal path; the ones worth knowing are [below](#paths-navigate-takes). The host does not wait for it (the action loop is a synchronous `forEach`), so the next action fires immediately, against the page you are leaving. On a phone it also closes the sidebar drawer, as the portal's own entries do — from any surface, so a widget or tab that navigates needs no step of its own for that. A path that is already open replaces the current history entry instead of adding one, so navigating on every search query is safe.
- **`openInfoPanel`** — `"info_details"`, `"info_members"`, `"info_history"`, `"info_share"`, `"info_metadata"` (portal 4.1), or the `key` of your own info-panel item, passed unprefixed (the host makes `info_plugin-<key>` itself). Those five (four before 4.1) are the only portal tabs it knows: any other string, `"info_ai_chat"` included, is taken for a plugin key and prefixed, and no tab at all stores an invalid view and loses the user's remembered one — so always pass a tab. **It closes your modal, aside, settings aside and selector first** — the panel is not a second surface beside them, so anything the user was filling in is gone. To send someone from a list into an item with your tab already open, this is the pair to use — `navigate(path)` then `openInfoPanel(key)`, unaffected by the unsequenced navigation because the panel belongs to no page — not a modal reproducing the tab, which would show the row's data in a surface the user cannot act on.
- **`sendPostMessage`** — the target iframe must be in the DOM, and the page receives a **string**: the portal `JSON.stringify`s `message` and posts it with target origin `"*"`, so the frame parses `event.data` itself and nothing secret goes in the message ([post-message-plugin.md](../plugins/post-message-plugin.md)).
- **`showHtmlInFrame`** (SDK 3.1) — HTML the plugin does not control, a mail body or an HTML file, shown in an `<iframe>` of the plugin's own that is already in the DOM, found by `frameId`. The portal points the frame at its html-frame page: the content's images, styles and fonts load from any site with no `cspDomains` entry, and its frame is sandboxed, so it runs no script and cannot reach the portal. The page isolates the HTML and does not clean it: run it through `dompurify` ([dependencies.md](../dependencies.md)) and drop `meta`, `base`, forms and remote images nobody asked for first. `IHtmlFrame` in the installed SDK has the fields; the docs have no page for it yet.
- **`saveSettings`** — class-side only; a component uses `usePluginSettings().save()`. It stores the string and does nothing else — no `setAdminPluginSettingsValue`, no status re-read — and a failed request shows the portal's own error toast. `usePluginSettings().load()` JSON-parses what is stored, so a non-JSON string saved here reads back as `null` in a component.
- **`updateProps` / `updateContext`** — SDK 2 declarative trees only; **silently ignored** elsewhere, never an error.
- **`updateStatus`** — class-side only: the portal re-reads `getStatus()` and applies it — `active` registers every declared scope's items and loads the CSS, `hide` takes them back ([plugin.md](../plugins/plugin.md#iplugin--always-required)). Set the field first (`this.updateStatus(PluginStatus.hide)`), then return the action; the portal does not watch the field. A component has no counterpart: `usePluginSettings().save()` is the one moment the runtime re-reads the status.
- **`update*Items`** — make the portal re-read the plugin's map for that scope; from a component that is two steps, [below](#changing-an-item-from-a-component).

An event handler (`EventListener`) is not limited by the host either — why to keep it to item updates anyway is on [event-listener-item.md](../items/event-listener-item.md#the-event-fires-when-the-dialog-opens). Three actions work only from particular callers — `updateProps` and `updateContext` from an element of an SDK 2 tree, `updateCreateDialogModal` from the create dialog's own callbacks ([create-dialog.md](../components/create-dialog.md)) — and are ignored from anywhere else ([below](#which-actions-work-from-which-callback)). There is no action for opening the settings aside (`openInfoPanel` closes it).

## Surfaces the portal draws

The SDK's [`interfaces/components`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/components.md) — the surfaces the **host** renders on the plugin's behalf, as opposed to the mounting points each item scope contributes ([common-fields.md](../items/common-fields.md)) and the components the plugin writes itself ([rendering.md](rendering.md#where-components-render)). A modal, a picker, the create-file prompt, the media viewer, the progress button — [modal-dialog.md](../components/modal-dialog.md), [selector.md](../components/selector.md), [create-dialog.md](../components/create-dialog.md), [media-viewer.md](../components/media-viewer.md), [floating-operations-button.md](../components/floating-operations-button.md), a question in the corner — [notification-card.md](../components/notification-card.md), and the panel of messages behind a sidebar badge, which no action opens — [notification-panel.md](../components/notification-panel.md): reach for these before building a list, a file-name field or a progress modal of your own, because they carry the portal's search, paging, validation and look. Each page links the docs page with the surface's props and types and records what that page does not say — the host's behaviour.

Every shape there is the same from a component (`usePluginActions()`) and from a class-side `IMessage` — the difference is only whether the payload travels as an argument or as a field. What none of them do is manage each other: the portal renders each surface from its own visibility flag, so **one portal-drawn surface at a time** is the plugin's job to enforce. The notification card is the exception: it stands above the others, a dialog included, and leaves them open.

The declarative primitives that also live in that folder — [`IBox`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/components/IBox.md), `IButton`, `IText`, `IInput` and the rest of the `body: IBox` tree — belong to SDK 2 and are not used by a module plugin ([sdk-2-plugins.md](../sdk-2-plugins.md)).

## Paths `navigate` takes

Every portal section is a route ending in `/filter`, and an entity is that route with its id in the middle. Guessing gets you a redirect to the root.

**The path alone does not open a room — `?folder={id}` is what does.** The Files section tells "the rooms list" from "one room's contents" by the **query string**, not the path, so a path-only link is taken for the list and the address bar is rewritten from that state: a literal `/rooms/shared/undefined/filter?searchArea=…` is the signature. Repeat the id in both places.

| Where | Path |
|---|---|
| A room, by id | `/rooms/shared/{id}/filter?folder={id}` — archived: `/rooms/archived/{id}/filter?folder={id}` |
| A folder inside a room | the same shape with the folder's id — `/rooms/shared/{folderId}/filter?folder={folderId}` |
| The Rooms list / the Archive | `/rooms/shared/filter` / `/rooms/archived/filter` |
| My documents / Recent / Favourites / Trash | `/rooms/personal/filter` / `/recent/filter` / `/files/favorite/filter` / `/files/trash/filter` |
| Your own `ArticleNavigation` page | `/p/{key}` — under `Section.Accounts` `/accounts/p/{key}`, under `Section.Settings` `/portal-settings/p/{key}`, under `Section.DeveloperTools` `/developer-tools/p/{key}` |
| Your own `ProfileTab` | `/profile/p/{key}` |
| Your own `SettingsTab` | `/portal-settings/{section}/p/{key}` — `{section}` is `customization`, `security`, `backup`, `integration` or `ai-settings` ([settings-tab-item.md](../items/settings-tab-item.md#fields)) |
| A document, in the editor | **not a `navigate` path** — `/doceditor?fileId={id}` opened as a page load, [below](#opening-a-document-is-a-page-load) |

Which of the two room paths a room takes is normally already known — you listed it with `searchArea` (`Active` or `Archive`), so carry that through to the link; sending someone to the wrong one shows an empty list rather than an error. Otherwise the room's own `rootFolderType` decides it, against `FolderType.Archive` = **20**, which is also the test that separates "archive this" from "restore this": `security.Move` only says whether this user may do either, so a row action gated on it alone offers to archive an archived room. The SDK types the field as a bare `number` and exports no constant, so name your own (`const ARCHIVE_ROOT = 20`) rather than leaving a literal in a condition.

### Opening a document is a page load

The editor is a separate application at `/doceditor`, outside the SPA router's routes — `navigate()` there lands on the portal's 404 element. Open it as the portal does: a page load of a URL built from the id.

```ts
const openInEditor = (id: string | number, sameTab = false) =>
  window.open(`/doceditor?fileId=${encodeURIComponent(String(id))}`, sameTab ? "_self" : "_blank");
```

`fileId` with a capital I is what the client's own links carry; `&action=view` opens read-only; the portal uses `_blank` unless the user's *Open documents in the same tab* setting (`openEditorInSameTab` in [`GET /files/settings`](https://api.onlyoffice.com/docspace/api-backend/usage-api/files/settings/get-files-settings.md)) is on; a portal under a path prefix needs it in front (`getAPI().proxy`). **`webUrl` and `viewUrl` are not links to reuse**: `webUrl` changes shape with the file type — the editor with the legacy lower-case `fileid=` for editable formats, `action=view` for convert-only ones, the media viewer for images, a download for the rest — and `viewUrl` is always the download. Keep the id, build the path.

## Changing an item from a component

**Changing an item from a component is two steps:** mutate the map through the plugin instance, then ask for a redraw — `setState` cannot reach the class, because item metadata lives on it, outside the React tree.

```ts
plugin.updateArticleNavigationItem({ ...pageItem, label: `Visits (${++visits})` });
updateArticleNavigationItems();
```

A navigation sub-item changes through its parent's `items`, never on its own ([article-navigation-item.md](../items/article-navigation-item.md#sub-items)).

`ArticleWidget` keeps one item, not a map: `plugin.setArticleWidgetItem(next)` — `null` clears it and hands the slot to the next plugin — then `updateArticleWidgetItem()`.

## Which actions work from which callback

| Callback belongs to | `updateProps` / `updateContext` | `updateCreateDialogModal` | `saveSettings` / `updateStatus` | everything else |
|---|---|---|---|---|
| A React component (`usePluginActions()`) | not offered — a component owns its state | not offered | not offered — `usePluginSettings().save()` stores the value and re-reads the status | all work |
| A menu item, file click, `subMenu.onClick`, event handler, selector, notification panel or PostMessage callback, `onCopy` of a `FilesSelector` item | **silently ignored** — the setter they need belongs to a mounted element | **silently ignored** | works | all work |
| The create dialog's own `onSave`, `onError`, `onChange`, `onSelect` | **silently ignored** | works | works | all work |
| An element of an SDK 2 declarative tree | works | **silently ignored** | works | all work |

**Nothing here throws**, and that is the trap: the dispatcher calls every setter optionally (`setElementProps?.()`, `updatePropsContext?.()`), so an action that has no home is a no-op with no console line — the plugin looks correct and does nothing. Almost nothing in the plugin layer throws at all: the React API client on a rejected path, the runtime hooks outside a component, the import shim on a missing external, and a module bundle with no default export.
