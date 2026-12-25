# ItemBadge

A small mark on a room in the room list that tells the state of the room — a meeting is running and three people are in it, a document waits for approval. It is a **state, not a counter of news**: the number of unread messages, of a section or [of a room](article-badge-item.md#numbers-on-the-rooms), goes to [`ArticleBadge`](article-badge-item.md), which adds it to the portal's own number of new files. This badge stands beside that number.

| | |
|---|---|
| Types | `IItemBadgeItem`, `IItemBadge`, `IItemBadgePlugin` — in the installed SDK (`dist/interfaces/items/IItemBadgeItem.d.ts`, `dist/interfaces/plugins/IItemBadgePlugin.d.ts`); the docs have no page for them yet |
| The loader reads | `getItemBadgeItems()`, keyed by `key` |
| Role filter | `usersTypes` — [the filter field trap](common-fields.md#the-filter-field-trap) |
| Device filter | `devices` |
| People and groups filter | `users`, `groups` — as on [ArticleNavigation](article-navigation-item.md#showing-the-entry-to-some-people-only) |
| Surface | a chip beside the portal's own badges of the room; no `component` |
| Redraw after a change | `updateItemBadgeItems` ([actions.md](../react/actions.md#changing-an-item-from-a-component)) |

## Fields

Each field, with its type and a line, is in the installed SDK's `IItemBadgeItem` and `IItemBadge`; what the portal does beyond it:

- `rooms` is a **plain object** with one badge per room ID. A `Map` or an array shows nothing and reports nothing: fill an object in a loop. `Object.fromEntries` works too, but `npm run typecheck` refuses it until `lib` has `"ES2019"` ([dependencies.md](../dependencies.md)). The whole object is replaced on `updateItemBadgeItem`, so pass every room that has a badge, not only the changed one.
- `icon` and `tooltip` are both required, and a badge without either is not drawn. The icon is filled with the badge's own color by its shape, 12×12 px, so draw a simple SVG without a background.
- `label` is for a number or one short word: it is cut at 80 px. **Tiles leave out a label that is a text** and keep a number, so pass a count as a number, `3` and not `"3"`; **phones show the icon only**. So whatever the label says has to be in `tooltip` as well — the **+N** list shows the tooltip only, too. A label that is neither a string nor a number is left out.
- `onClick` takes no arguments and returns an [`IMessage`](../react/actions.md) or nothing; it closes over the room it was made for. The click does not open or select the room, and a double click runs it once. Without `onClick` the badge is only a mark, and a click shows its tooltip. What it throws the portal catches with the toast *Something went wrong*.
- There is no color field: every plugin's badge looks the same, in the accent color of the theme.
- The filters are applied when the item is registered, like every item's — a changed list takes `updateItemBadgeItems` (or the settings save that re-registers the plugin) to take effect. They hide the badges, they do not protect the data behind them.

A portal before 4.1 skips the scope without a word, and the plugin's other scopes work as before.

## Where it renders

On the rooms of the room list, in the table, the rows and the tiles. **Not** on files and folders, private rooms, room templates, archived rooms and the items of AI Chat, and there is no scope for those.

**One badge per room is visible.** When several items have one for the same room, the first by plugin name is shown and the rest open from a **+N** button next to it, as a menu of their icons and tooltips with the same clicks. So a badge may be hidden behind another plugin's: do not make it the only way to a feature. A plugin that has two things to say about a room says them in one badge.

## Example

```ts
export const meetingsBadge = (meetings: Meeting[] = []): IItemBadgeItem => {
  const rooms: Record<string, IItemBadge> = {};

  meetings.forEach(({ roomId, people, url }) => {
    rooms[roomId] = {
      icon: "camera.svg",
      label: people,
      tooltip: t("meeting.running", { people }),
      onClick: () => {
        window.open(url, "_blank", "noopener");
      },
    };
  });

  return { key: "my-plugin-meetings", rooms };
};
// in onLoadCallback: this.addItemBadgeItem(meetingsBadge());
```

## Where the badges come from

The portal asks for nothing: the plugin does not learn which rooms are on the screen, and the item has no loader. An `onLoadCallback` that waits for a request [delays the whole plugin](../portal.md#what-actually-breaks-the-portal), so register the item empty and fill it from a component that stays on the screen — an [`ArticleButton`](article-button-item.md) or [`ArticleWidget`](article-widget-item.md) in the sidebar (in a collapsed one a widget is mounted only while its dropdown is open):

```tsx
const { updateItemBadgeItems } = usePluginActions();

useEffect(() => {
  let active = true;
  const refresh = () =>
    loadRunningMeetings()
      .then((meetings) => {
        if (!active) return;
        plugin.updateItemBadgeItem(meetingsBadge(meetings));
        updateItemBadgeItems();
      })
      .catch(() => {}); // the last known state stays

  refresh();
  const timer = setInterval(refresh, 60_000);
  return () => {
    active = false;
    clearInterval(timer);
  };
}, []);
```

Ask for all the rooms in one request, and take a finished state away the same way: a room left out of `rooms` loses its badge on the next `updateItemBadgeItems`.
