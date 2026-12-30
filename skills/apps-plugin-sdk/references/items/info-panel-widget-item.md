# InfoPanelWidget

A block of the plugin's own under the item's title in the info panel: a status, a short summary, a button such as "Join the meeting". The plugin shows it on whichever tab of the portal is open, or only on the portal tabs it names; plugin tabs show no widgets. It can also go under the name of a [person or a group in Contacts](#people-and-groups-in-contacts).

| | |
|---|---|
| Types | `IInfoPanelWidgetItem`, `IInfoPanelWidgetPlugin`. They are in the installed SDK (`dist/interfaces/items/IInfoPanelWidgetItem.d.ts`, `dist/interfaces/plugins/IInfoPanelWidgetPlugin.d.ts`); the docs have no page for them yet |
| The loader reads | `getInfoPanelWidgetItems()`, keyed by `key` |
| Role filter | `usersTypes` — [the filter field trap](common-fields.md#the-filter-field-trap) |
| Device filter | `devices` |
| People and groups filter | `users`, `groups`, the same as on [ArticleNavigation](article-navigation-item.md#showing-the-entry-to-some-people-only) |
| Surface | a block under the title, `component` |
| `useCurrentFile()` | the selected file, folder or room, live, as on an [InfoPanel](info-panel-item.md) tab; `null` in Contacts |
| `usePluginRuntime().currentContact` | the person or the group selected in Contacts, live; `null` elsewhere |
| Redraw after a change | `updateInfoPanelWidgetItems` ([actions.md](../react/actions.md#changing-an-item-from-a-component)) |

## Fields

The installed SDK's `IInfoPanelWidgetItem` gives each field with its type and a one-line description. The portal also does the following:

- `filesType`, `filesExsts`, `roomType`, `itemSecurity` and `itemId` choose the selections exactly as they do for an [InfoPanel tab](info-panel-item.md#fields), with the same traps:
  - a room is admitted only through `room`;
  - `filesExsts` is checked only for a file admitted as `file`;
  - `roomType` is checked only on a room, so a widget meant for some rooms also lists `filesType: [FilesType.room]`.

  Without `filesType`, the widget shows for every file, folder and room, or for none when it has `contactTypes`.
- `tabs` names the portal tabs the widget shows on, the way [`openInfoPanel`](../react/actions.md) takes them: `"info_members"`, `"info_history"`, `"info_details"`, `"info_share"`, `"info_metadata"`. Without `tabs`, the widget is on every portal tab; an empty list shows it nowhere. The key of an InfoPanel tab never matches, your own included: a plugin tab shows no widgets, so a block meant for your own tab goes into that tab's component. A tab the selection does not have simply never matches, so `["info_members"]` on a file shows nothing.
- `usersTypes`, `devices`, `users` and `groups` are checked once, when the widget is registered; the selection filters and `tabs` on every selection and every tab switch, against the item as it was registered. A changed item takes effect only after `updateInfoPanelWidgetItems`, or after a settings save, which registers the plugin again.
- Anything the filters cannot express, for example "only while a meeting is on", is decided in the component: it returns `null`. A slot where every widget returns `null` takes no space.

A portal before 4.1 has no plugin widgets. It skips the scope silently, and the plugin's other scopes keep working.

## Where it renders

The widget goes under the title of the selected item and above the tab's content, on every portal tab its `tabs` allow. Switching to a tab it does not list, or to a plugin tab, unmounts it, and switching back mounts it again, so its effects run again.

- **Scrolling.** It is not sticky: only the title stays at the top, and the widget scrolls away with the tab's content.
- **Order.** Widgets of several plugins stack in plugin-name order, 8px apart, with 16px below the last one.
- **Width.** The block is as wide as the panel's content column: 360px in the default 400px panel. On a desktop the person can drag the panel out to 800px, which gives the block 760px, and the portal remembers that width. Lay the widget out fluidly.
- **Where it is not shown.** There are no widgets for a multi-selection, in Trash, on the root folder, on a room template, on an AI agent or an agent template, or on a private item or in a private room, nor where the panel draws a placeholder in place of the item: an item opened through an expired external link, or a room whose external link still asks for its password. A plugin tab is not shown in those places either.

The component stays mounted while the person moves from one selection to the next, so `useCurrentFile()` changes under it. Fetch in an effect keyed on `file?.id`, as a tab does.

The component is wrapped like any other ([rendering.md](../react/rendering.md#where-components-render)). If it throws, this widget is blank until the selection changes.

Keep it to a few lines: a status, one action. It pushes the content of every portal tab down, so anything longer belongs on an [InfoPanel](info-panel-item.md) tab.

## People and groups in Contacts

`contactTypes` (`ContactType.member`, `guest`, `group`) shows the widget in the info panel of Contacts, between the name of the selected person or group and their data. With `contactTypes` alone the widget is in Contacts only, without it never there; one that lists `filesType` as well is in both places. The panel has no tabs there, so `tabs` is not read, and of the selection filters only `itemId` is.

The component reads the selection from `usePluginRuntime().currentContact`, which has no hook of its own: `{ id, displayName, email, type }`. A group has no `email`, and a person without a name, such as one who has not accepted the invitation yet, has their email as `displayName`. A dialog the widget opens with `showModal` gets the same contact.

Who opens Contacts, and an action in the menu there: [context-menu-item.md](context-menu-item.md#people-and-groups-in-contacts).

```tsx
function WriteInChat() {
  const { currentContact, actions } = usePluginRuntime();
  if (!currentContact) return null;

  return (
    <Button scale size={ButtonSize.small} label={t("write")}
      onClick={() => actions.navigate(`/p/my-plugin-chat?user=${currentContact.id}`)} />
  );
}
// { key: "my-plugin-write", component: WriteInChat, contactTypes: [ContactType.member, ContactType.guest] }
```

## Example

```ts
export const meetingWidget = (): IInfoPanelWidgetItem => ({
  key: "my-plugin-meeting", component: MeetingNow, filesType: [FilesType.room],
  tabs: ["info_members", "info_details"],
});
// in onLoadCallback: this.addInfoPanelWidgetItem(meetingWidget());
```
