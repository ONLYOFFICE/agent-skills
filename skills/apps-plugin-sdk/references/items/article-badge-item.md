# ArticleBadge

Messages of the plugin's own behind the badge of a portal section — documents waiting for approval on Rooms, a finished conversion on Files. They share the section's one badge and its panel with the new files, so the user finds them where they already look. Messages that belong to the plugin's own page go on that page's sidebar entry instead: [`badge` and `notifications`](article-navigation-item.md#a-counter-and-its-messages) of its `ArticleNavigation` item. The state of one room, a running meeting for one, is an [`ItemBadge`](item-badge-item.md) on that room.

| | |
|---|---|
| Types | `IArticleBadgeItem`, `IArticleBadgePlugin` — in the installed SDK (`dist/interfaces/items/IArticleBadgeItem.d.ts`, `dist/interfaces/plugins/IArticleBadgePlugin.d.ts`); the docs have no page for them yet |
| The loader reads | `getArticleBadgeItems()`, keyed by `key` |
| Role filter | `usersTypes` — [the filter field trap](common-fields.md#the-filter-field-trap) |
| Device filter | `devices` |
| People and groups filter | `users`, `groups` — as on [ArticleNavigation](article-navigation-item.md#showing-the-entry-to-some-people-only) |
| Surface | the badge of a section and the panel it opens; no `component` |
| Redraw after a change | `updateArticleBadgeItems` ([actions.md](../react/actions.md#changing-an-item-from-a-component)) |

## Fields

Each field, with its type and a line, is in the installed SDK's `IArticleBadgeItem`; what the portal does beyond it:

- `section` is `"files"`, `"rooms"`, `"forms"` or `"ai-hub"` (AI Chat), a plain string typed as those four — no enum for it. The badge is the one on the section itself, not on its sub-items, and while the section is not in the sidebar the item shows nowhere. **There is no Private section**: private rooms take no plugin messages.
- `count` is added to the number of new files, so 3 files and `count: 2` show **5**. At `0` the item is not in the panel at all, and a section with no new files has no badge. In a collapsed sidebar the section has only a dot, and its panel opens once the sidebar is expanded. It is drawn before the messages are loaded and not corrected afterwards, so keep it equal to what `onLoad` returns.
- `label` is the heading above the messages and the title of the error toast. The plugin translates it itself; name the plugin or the kind of message ("Approvals"), since several plugins may share the panel.
- `notifications` is the [notification panel](../components/notification-panel.md): `onLoad`, `onMarkAsRead`, and what a message can carry.
- The filters are applied when the item is registered, like every item's — a changed list takes `updateArticleBadgeItems` (or the settings save that re-registers the plugin) to take effect. They hide the messages, they do not protect the data behind them.

A portal before 4.1 skips the scope without a word, and the plugin's other scopes work as before.

## Where it renders

At the top of the section's panel, above the new files. Each item is a group under its `label`, the groups ordered by plugin name; a group shows its three newest messages and folds the rest into *and N more*. There are no day headings here: they belong to the files below.

*Mark as read* is **one button for everything in the panel**: it marks the files as read and calls `onMarkAsRead` of every plugin whose messages loaded. A plugin that throws there gets its error toast and does not hold the files back. A plugin without `onMarkAsRead` keeps its number after the click, while the files next to it lose theirs — supply it.

## Example

```ts
export const approvalsBadge = (count = 0): IArticleBadgeItem => ({
  key: "my-plugin-approvals-badge",
  section: "rooms",
  label: t("approvals.heading"),
  count,
  usersTypes: [UserRole.owner, UserRole.fullAdmin, UserRole.roomAdmin],
  notifications: {
    onLoad: async () => ({
      notifications: (await loadApprovals()).map((approval) => ({
        id: approval.id,
        date: approval.requestedAt,
        title: approval.documentTitle,
        text: t("approvals.from", { author: approval.author }),
        onClick: () => ({
          actions: [Actions.navigate],
          navigatePath: `/p/my-plugin-approvals?id=${encodeURIComponent(approval.id)}`,
        }),
      })),
    }),
    onMarkAsRead: async () => {
      await markApprovalsAsSeen();
      plugin.updateArticleBadgeItem(approvalsBadge(0));
      return { actions: [Actions.updateArticleBadgeItems] };
    },
  },
});
// in onLoadCallback: this.addArticleBadgeItem(approvalsBadge());
```

The click opens the plugin's own page, so the plugin needs an [`ArticleNavigation`](article-navigation-item.md) item with the key `my-plugin-approvals` as well: a badge item has no page. The number comes later, from a component: [Where the number comes from](../components/notification-panel.md#where-the-number-comes-from).
