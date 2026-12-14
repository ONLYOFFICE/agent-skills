# InfoPanelWidget

A block of the plugin's own under the item's title in the info panel: a status, a short summary, a button such as "Join the meeting". The plugin shows it whichever tab is open, or only on the tabs it names.

| | |
|---|---|
| Types | `IInfoPanelWidgetItem`, `IInfoPanelWidgetPlugin`. They are in the installed SDK (`dist/interfaces/items/IInfoPanelWidgetItem.d.ts`, `dist/interfaces/plugins/IInfoPanelWidgetPlugin.d.ts`); the docs have no page for them yet |
| The loader reads | `getInfoPanelWidgetItems()`, keyed by `key` |
| Role filter | `usersTypes` — [the filter field trap](common-fields.md#the-filter-field-trap) |
| Device filter | `devices` |
| People and groups filter | `users`, `groups`, the same as on [ArticleNavigation](article-navigation-item.md#showing-the-entry-to-some-people-only) |
| Surface | a block under the title, `component` |
| `useCurrentFile()` | the selected file, folder or room, live, as on an [InfoPanel](info-panel-item.md) tab |
| Redraw after a change | `updateInfoPanelWidgetItems` ([actions.md](../react/actions.md#changing-an-item-from-a-component)) |

## Fields

The installed SDK's `IInfoPanelWidgetItem` gives each field with its type and a one-line description. The portal also does the following:

- `filesType`, `filesExsts`, `roomType`, `itemSecurity` and `itemId` choose the selections exactly as they do for an [InfoPanel tab](info-panel-item.md#fields), with the same traps:
  - a room is admitted only through `room`;
  - `filesExsts` is checked only for a file admitted as `file`;
  - `roomType` is checked only on a room, so a widget meant for some rooms also lists `filesType: [FilesType.room]`.

  Without `filesType`, the widget shows for every selection.
- `tabs` names the tabs the widget shows on, the way [`openInfoPanel`](../react/actions.md) takes them: `"info_members"`, `"info_history"`, `"info_details"`, `"info_share"`, `"info_metadata"`, or the bare `key` of an InfoPanel tab, yours or another plugin's. Without `tabs`, the widget is on every tab; an empty list shows it nowhere. A tab the selection does not have simply never matches, so `["info_members"]` on a file shows nothing.
- `usersTypes`, `devices`, `users` and `groups` are checked once, when the widget is registered; the selection filters and `tabs` on every selection and every tab switch, against the item as it was registered. A changed item takes effect only after `updateInfoPanelWidgetItems`, or after a settings save, which registers the plugin again.
- Anything the filters cannot express, for example "only while a meeting is on", is decided in the component: it returns `null`. A slot where every widget returns `null` takes no space.

A portal before 4.1 has no plugin widgets. It skips the scope silently, and the plugin's other scopes keep working.

## Where it renders

The widget goes under the title of the selected item and above the tab's content, on every tab its `tabs` allow, including a plugin tab with `isHeaderVisible: false`. Switching to a tab it does not list unmounts it, and switching back mounts it again, so its effects run again.

- **Scrolling.** It is not sticky: only the title stays at the top, and the widget scrolls away with the tab's content.
- **Order.** Widgets of several plugins stack in plugin-name order, 8px apart, with 16px below the last one.
- **Width.** The block is as wide as the panel's content column: 360px in the default 400px panel. On a desktop the person can drag the panel out to 800px, which gives the block 760px, and the portal remembers that width. Lay the widget out fluidly.
- **Where it is not shown.** There are no widgets for a multi-selection, in Trash, on the root folder, on a room template, on an AI agent or an agent template, or on a private item or in a private room, nor where the panel draws a placeholder in place of the item: an item opened through an expired external link, or a room whose external link still asks for its password. A plugin tab is not shown in those places either.

The component stays mounted while the person moves from one selection to the next, so `useCurrentFile()` changes under it. Fetch in an effect keyed on `file?.id`, as a tab does.

The component is wrapped like any other ([rendering.md](../react/rendering.md#where-components-render)). If it throws, this widget is blank until the selection changes.

Keep it to a few lines: a status, one action. It pushes every tab's content down, so anything longer belongs on an [InfoPanel](info-panel-item.md) tab.

## Example

```ts
export const meetingWidget = (): IInfoPanelWidgetItem => ({
  key: "my-plugin-meeting", component: MeetingNow, filesType: [FilesType.room],
  tabs: ["info_members", "info_details"],
});
// in onLoadCallback: this.addInfoPanelWidgetItem(meetingWidget());
```
