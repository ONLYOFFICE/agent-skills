# ArticleNavigation

A whole screen of the plugin's own — a dashboard, a list, a workspace.

| | |
|---|---|
| Types | [`IArticleNavigationItem`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/items/IArticleNavigationItem.md), [`IArticleNavigationPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IArticleNavigationPlugin.md) |
| The loader reads | `getArticleNavigationItems()`, keyed by `key`, which is also the URL segment |
| Role filter | `usersTypes` — [the filter field trap](common-fields.md#the-filter-field-trap) |
| People and groups filter | `users`, `groups` — [below](#showing-the-entry-to-some-people-only) |
| Surface | a full page at `/p/<key>` (under the section's path), `component`; with `items`, sub-items under the entry, each a page of its own ([below](#sub-items)); with `dashboardCard`, also a card on the Home page ([below](#a-card-on-the-home-page)); with `developerToolsCard`, a card on the Developer Tools overview ([below](#in-developer-tools)); with `badge`, a counter on the entry, and with `notifications` the panel it opens ([below](#a-counter-and-its-messages)) |
| `useCurrentFile()` | `null` |
| Redraw after a change | `updateArticleNavigationItems` ([actions.md](../react/actions.md#changing-an-item-from-a-component)) |

## Fields

Each field, with its type and a line, is on [`IArticleNavigationItem`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/items/IArticleNavigationItem.md), the sections on [`Section`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/enums/Section.md); what the portal does beyond it:

- `key` is the last URL segment — `/p/<key>`, `/accounts/p/<key>`, `/portal-settings/p/<key>` or `/developer-tools/p/<key>`. Keep it to letters, digits and hyphens: a portal before 4.1 puts the key in the address as is, so a `/`, `?` or `#` breaks the link (4.1 encodes it), and a `navigate` of the plugin's own to the page has to `encodeURIComponent` any other key.
- A rename needs `updateArticleNavigationItem` + `updateArticleNavigationItems()`.
- `component` is the whole page. `useCurrentFile()` is `null`; work from `useCurrentUser()` and `usePluginAPI()`.
- `appears` restricts the entry to those sidebars **and** the page to their paths. Left out, the entry is in Files, Accounts and Settings: Developer Tools takes only an item that lists it ([below](#in-developer-tools)).
- `icon` must be an **SVG** asset: the sidebar inlines it as SVG markup, so a `.png` or `.jpg` draws an empty slot. It is drawn at 16×16 and recolored with the other entries: every `path` and `circle` is filled in their color, whatever `fill` it carries — an outline drawn with a stroke turns solid — while a `rect`, `ellipse`, `polygon` or `line` keeps its own color. Give it a `viewBox` (without one it is cropped, not scaled) and draw it with filled paths and circles only.

A first-class entry beside Rooms and Documents; the page is a full section — own route, deep-linkable, the portal's header and sidebar around it, no folder context. An unknown key or a section not in `appears` redirects to the root. The scope for anything that is a **screen**: dashboards, lists, a plugin's own workspace.

## Showing the entry to some people only

`usersTypes` narrows the entry by role. For named people and groups (a CRM for the Sales group and the director) set `users` and `groups`, user and group ids, on the item. The portal shows it to the listed users and to the members of the listed groups. An empty array lists no one, leaving both out means everyone, and every other filter must still match.

Keep the lists in the plugin's settings so an admin changes them without re-uploading the plugin:

- the settings page picks ids with `showSelector({ type: SelectorType.People, props: { isMultiSelect: true } })`, adding `withGroups: true, isGroupsOnly: true` for groups (`isGroupsOnly` alone is ignored, and `SelectorType.Groups` picks a single group), and stores them with `usePluginSettings().save()`;
- `setAdminPluginSettingsValue`, which the portal calls for every user with the stored string once the plugin declares the `Settings` scope, registers the item with those lists. Register it there and not in `onLoadCallback`, so the entry never shows before its access is known. Spread the lists onto the item only while access is restricted (`restricted ? { users, groups } : {}`): stored empty lists would hide the entry from everyone.

Settings are one string of 4096 characters (255 before 4.1), so about 100 ids. Portals before 4.1 ignore both fields and show the entry to everyone. The filter hides the entry and its page, but the plugin's code still loads for every user. Data behind the page is protected only by the service that serves it. Working plugin: [`samples/workspace-app`](https://github.com/ONLYOFFICE/docspace-plugin-sdk/tree/master/samples/workspace-app).

## A card on the Home page

`dashboardCard` puts the page among the apps on the Home page as well, after the portal's own: the item's `label` as the title, its `icon` at 16px, `description` under them (the plugin's description from the manifest without one), and a button worded `buttonLabel` ("Open" without one). The button navigates to the page; with `onClick` it calls that instead, as a class-side callback whose returned `IMessage` is dispatched — so it [catches its own errors](../plugins/plugin.md#two-kinds-of-callback), and since nothing stops a second click while it runs, a slow one guards itself.

The card goes to everyone who sees the entry — every filter above applies — and who can open its page: it links to the first section in `appears` (`Section.Files` without `appears`) that the person may enter. Files is open to everyone signed in, Accounts to the owner, full admins and room admins, Settings to the owner and full admins, Developer Tools as its visibility setting says ([below](#in-developer-tools)); a person who can open none of the listed sections gets no card. The card always carries the portal's *Enabled* badge. A portal before 4.1 ignores the field. For a block with content of its own on that page, use [`DashboardWidget`](dashboard-widget-item.md).

## In Developer Tools

`Section.DeveloperTools` puts the entry in the Developer Tools sidebar, in an *Integrations* group under the portal's own tools, and the page at `/developer-tools/p/<key>`. The section is **opt-in**: an item without `appears` stays out of it, so list it alone or beside the others (`appears: [Section.Settings, Section.DeveloperTools]`). Developer Tools is open to everyone but guests, or only to the owner and full admins once Settings → Security → *Developer Tools visibility* is off; the item's own filters apply on top.

`developerToolsCard` puts a card on the Developer Tools overview, after the portal's own tools and drawn like them: the item's `label` as the title, its `icon` at 16px on a tinted square, `description` under them (the plugin's description from the manifest without one), and a link worded `buttonLabel` ("Open" without one). The link and the rest of the card open the item's Developer Tools page; with `onClick` they call that instead, a class-side callback exactly as on [`dashboardCard`](#a-card-on-the-home-page). The card links to that one section, so **without `Section.DeveloperTools` in `appears` there is no card** — the validator reports it. The card carries no badge.

A portal before 4.1 knows neither: the field is ignored, and an item whose `appears` lists only `Section.DeveloperTools` is shown nowhere.

## Sub-items

`items` puts entries under the item in the sidebar, one level deep, like the portal's own sub-sections (Files > My documents). Clicking the parent opens the parent's own page — its `component` is still required — and expands the sub-menu; the open sub-item is marked active and its parent expanded, and the collapsed (icon-only) sidebar lists the active parent's children flat.

A sub-item is a complete item, stored beside its parent as one: its own `label`, `icon` (an SVG, as [above](#fields)), `component` for its own page, the filters `usersTypes`, `devices`, `users` and `groups` applied to it, `appears`, `dashboardCard` and `developerToolsCard`. Its `key` is its page address `/p/<key>`, so it is namespaced and unique like any other key — a sub-item without a key, or with the key of another item or an earlier sub-item of the plugin, is skipped.

- **A sub-item exists only under its parent.** A parent hidden by a filter takes its sub-items with it, sidebar entries and pages alike (their addresses redirect to the root), and a sub-item stays within its parent's sections: its own `appears` can narrow them, not add to them, so a section it lists outside them has neither an entry nor a page for it.
- **Without `appears` a sub-item takes its parent's** — under a parent pinned to `[Section.DeveloperTools]` it follows the parent there, and its `developerToolsCard` needs `DeveloperTools` in that inherited list.
- **`items` on a sub-item is ignored**: the SDK types leave it off, and the portal draws one level.
- **A sub-item changes through its parent**: `plugin.updateArticleNavigationItem({ ...parent, items: nextItems })`, then `updateArticleNavigationItems()`. The plugin's map is keyed by `key`, so a sub-item passed on its own is stored as a top-level item with the same key, and takes the sub-item's place.

- **A sub-item has a counter of its own**, `badge` and `notifications` as [below](#a-counter-and-its-messages). A folded parent does not add its sub-items' numbers up, so give the parent the total as its own `badge` if it has to show them.

A portal before 4.1 ignores `items`: the parent shows, its sub-items and their pages do not exist. The validator checks every sub-item as an item and reports a repeated key.

## A counter and its messages

`badge` puts a number on the entry — unread chats, open tasks. Nothing is shown for `0`, `"0"`, an empty string or no value; a string is shown as it is, so `"new"` works as well. A number above 999 reads `999+` when the badge has messages behind it; a bare counter is not shortened, so pass `"999+"` yourself.

`notifications` makes that badge open a panel with the messages behind the number; without it the badge is only a counter. The panel opens **from the badge alone**: at `0` there is no badge, and nothing to open. In a collapsed sidebar the entry has only a dot instead of the badge, so the number and the panel need the sidebar expanded. What `onLoad` returns, how the messages are drawn, how a failed request looks, *Mark as read* and where the number comes from are on [notification-panel.md](../components/notification-panel.md) — the two rules worth knowing before opening it are that the plugin lowers `badge` itself in `onMarkAsRead` and returns `Actions.updateArticleNavigationItems`, and that the callbacks let an error through instead of catching it.

Messages about the portal's own files and rooms fit better on the badge of that section: [`ArticleBadge`](article-badge-item.md). A portal before 4.1 ignores both fields.

## Where it renders

The page is the section body — full width, scrolls, and **already padded** below and at the inline start, and above in Files and Accounts but not in Settings and Developer Tools ([styles.md](../styles.md#conventions)), with only 3px at the inline end (7px in Settings and Developer Tools), left for the scrollbar, so an outer padding of your own doubles the gutter against a bare right edge; no heading, so a `Heading` and a ~640px cap on text read well.

**On a page, holding the width is your job.** The portal mounts the component with no markup of its own — an error boundary and the runtime provider, nothing else — directly inside the section body, whose only width guard is `max-width: 100vw`. That cap is measured against the viewport, so it does not subtract the sidebar the page sits beside: content wider than the space actually available is stopped by nothing and drags a horizontal scrollbar across the whole portal. Give the root `width: 100%; max-width: 100%; box-sizing: border-box` and `min-width: 0`, and keep every pixel `min-width` inside its own `overflow-x: auto` box. A single control that refuses to shrink does this as thoroughly as a wide table — and it is the harder one to see, because the page looks right until the window narrows.

## Example

```ts
export const roomsPageItem = (): IArticleNavigationItem => ({
  key: "my-plugin-rooms", label: t("rooms.navLabel"), icon: "icon-20.svg", component: RoomsPage, appears: [Section.Files],
  items: [
    { key: "my-plugin-rooms-archived", label: t("rooms.archivedLabel"), icon: "archive-20.svg", component: ArchivedRoomsPage },
  ],
});
// in onLoadCallback: this.addArticleNavigationItem(roomsPageItem());
```
