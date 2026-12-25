# The notification panel

The list of messages that opens from a badge in the sidebar: unread chats, mails, documents waiting for approval. The plugin returns the messages, the portal draws them as it draws its own list of new files, so there is no `component` and nothing to style.

The same `notifications` object goes in two places:

| The badge is on | Set | Page |
|---|---|---|
| the plugin's own sidebar entry or sub-item | `badge` and `notifications` of the item, scope `ArticleNavigation` | [article-navigation-item.md](../items/article-navigation-item.md#a-counter-and-its-messages) |
| the portal's own Files, Rooms, Forms or AI Chat | `count` and `notifications` of the item, scope `ArticleBadge` | [article-badge-item.md](../items/article-badge-item.md) |

Portal 4.1. The types are `INotificationPanel`, `INotification` and `INotificationAttachment` in the installed SDK (`dist/interfaces/utils/index.d.ts`), with a line on every field; the docs have no page for them yet. What the portal does beyond those lines:

## Loading the messages

- **`onLoad` runs every time the panel opens** — on a click on the badge, or after the pointer has rested on it for 1.5 s. Keep no list of your own for it, and nothing is loaded for a person who never opens the panel.
- **Let a failed request throw.** Unlike an item's click, the portal catches what the panel's callbacks throw: the user gets a toast *Something went wrong* titled with the item's `label`, and the plugin's messages are left out — a panel with nothing else in it closes. An `onLoad` that catches the error and returns an empty list tells the user there is nothing new, which is worse than the toast; one that returns a toast `IMessage` instead of the list counts as failed too.
- **Ten seconds is the limit.** An `onLoad` that takes longer counts as failed.
- **One bad entry costs the whole list**: `null` among the messages, or an object where the text goes, and the portal treats the load as failed. Build a conditional list with `.filter(Boolean)`.
- An empty list is a normal answer: the panel shows its empty state.
- It is a class-side callback, so it has no hooks: `fetch` against `getAPI()` with the [`API` scope](../plugins/api-plugin.md).

## The messages

- **`date` orders them**, the newest first, whatever order the plugin returns; on the plugin's own entry they are grouped by day as well — Today, Yesterday, then the date. A string `Date` cannot read goes last. The time is not shown: put it in `text` if it matters.
- `title` is one line and `text` two, both cut with an ellipsis. Everything is **plain text**: markup shows as it is written, so strip the HTML of a mail first.
- The picture is the first of these the message has: `avatar`, a URL drawn as a circle, where `""` gives the initials from `title` and leaving it out means no avatar; `icon`, a file from `assets/` at 24×24, **not recolored**, so it has to read on the light and the dark theme; the icon of the sidebar entry, recolored like the entry, or on a portal section the plugin's logo.
- `id` is unique within the list: the portal tells the rows apart by it.
- `roomId`, on a portal section only, is the room the message belongs to: it shows in the panel of that room as well, when the item gives the room a number in [`rooms`](../items/article-badge-item.md#numbers-on-the-rooms).

## Clicks

- A message with `onClick` is clickable, one without is plain text. The panel closes first, then the callback runs, and the `IMessage` it returns is dispatched like any other: `navigate`, `showModal`, `showToast` ([actions.md](../react/actions.md)).
- `attachments` are listed under the text, each with an `onClick` of its own. `onLocationClick` adds the *Open location* icon — for a file, `navigate` to its room. On a desktop the icon shows while the attachment is hovered or focused, on a tablet and a phone always.
- Clicking a message does not mark it as read. To do that, lower the number in its `onClick` and add the redraw action to what it returns.

## Mark as read

On the plugin's own entry `onMarkAsRead` gives the panel its *Mark as read* button, and without it there is none; the portal waits for it up to ten seconds and closes the panel, with the same error toast when it throws or has not finished by then. On a portal section the button is shared: new files bring it without the plugin, and beside them the panel closes as soon as the files are marked. Either way the returned `IMessage` is dispatched when it arrives, the panel closed or not.

**The number is the plugin's own**, and nothing lowers it by itself. Reset it on the item and return the action that redraws it, or the badge goes on announcing messages the user has just read:

```ts
onMarkAsRead: async () => {
  await markAllAsRead();
  plugin.updateArticleNavigationItem({ ...chatItem(), badge: 0 });
  return { actions: [Actions.updateArticleNavigationItems] };
},
```

On a portal section the item is `updateArticleBadgeItem({ …, count: 0 })` and the action `Actions.updateArticleBadgeItems`. **A sub-item changes through its parent**: `updateArticleNavigationItem({ ...parent, items: nextItems })` with the new `badge` in `nextItems` — passed on its own it becomes a top-level entry and takes the sub-item's place ([article-navigation-item.md](../items/article-navigation-item.md#sub-items)).

## Where the number comes from

The badge is drawn from the item before any message is loaded, so the plugin has to know the number first, and an `onLoadCallback` that waits for a request [delays the whole plugin](../portal.md#what-actually-breaks-the-portal). Register the item without a number, then raise it from a component that is on the screen — the plugin's page, an [`ArticleButton`](../items/article-button-item.md) or [`ArticleWidget`](../items/article-widget-item.md) in the sidebar (in a collapsed one a widget is mounted only while its dropdown is open) — with the usual [two steps](../react/actions.md#changing-an-item-from-a-component):

```tsx
useEffect(() => {
  let active = true;
  loadUnreadCount(api)
    .then((unread) => {
      if (!active) return;
      plugin.updateArticleNavigationItem({ ...chatItem(), badge: unread });
      updateArticleNavigationItems();
    })
    .catch(() => {}); // no number is better than a wrong one
  return () => {
    active = false;
  };
}, []);
```

Class-side code can change the item at any time, but only a returned `IMessage` or a component redraws it: a number set from a timer shows after the next redraw.

The number and the list are two requests, so take both from the same query, or the badge promises 3 and the panel shows 2.

## Checking it

`validate-plugin.mjs --invoke` calls `onLoad`, checks every message it returns, and clicks each message, attachment and *Mark as read*. The sandbox has no network, so a plugin that fetches its messages is reported as *not checked past its request*; the preview does not draw the panel either. Look at those on a portal: the messages, the empty list, a failed request, and the number after *Mark as read*.
