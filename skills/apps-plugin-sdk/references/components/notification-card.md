# Notification card

A card in the top right corner of any page that asks the user for an answer: an incoming call, a document that waits for approval, an invitation. The plugin passes the texts and the buttons, the portal draws the card, so there is no `component` and nothing to style.

| | |
|---|---|
| Types | `INotificationCard`, `INotificationCardButton` — in the installed SDK (`dist/interfaces/components/INotificationCard.d.ts`), with a line on every field; the docs have no page for them yet |
| Class side | `Actions.showNotificationCard` with `notificationCardProps`, `Actions.closeNotificationCard` with `notificationCardId` |
| From a component | `showNotificationCard(card)` / `closeNotificationCard(id)` on `usePluginActions()` |
| Surface | the top right corner, 360px wide, over every page of the portal and over an open dialog; the full width on a phone. Not in the document editor, which is a separate application |

Portal 4.1. An older one ignores the actions, and there the functions are missing from `usePluginActions()`: call `showNotificationCard?.(card)` in a plugin that has to run on 4.0 as well.

## Card, toast or dialog

| The user has to | Use |
|---|---|
| know what happened | [`showToast`](../react/actions.md#the-actions) — it goes away by itself and has no buttons |
| answer now, or soon, without leaving the work | a notification card |
| fill something in, or finish before going on | [`showModal`](modal-dialog.md) |
| look through what has come in, at any time | a badge and its [notification panel](notification-panel.md) |

A card covers the corner until it is answered, so show one only for a question that is really addressed to this user, and give it a `timeout` when the answer loses its meaning with time.

## One card per plugin

- **The same `id` updates the card on the screen**: it stays in its place and its `timeout` starts over. The new object replaces the old one whole, so send every field again from the factory that opened it.
- **Another `id` replaces it**, and the first question is gone without `onClose`. With several questions at once, keep the queue in the plugin and show the next one after an answer, or say "3 documents wait for your approval" and open a page.
- The portal shows the cards of at most **three** plugins, one under another. The rest wait for a free place, and their `timeout` runs meanwhile: it counts from `showNotificationCard`, so a card may close with `onClose` before the user has seen it. Leave `timeout` out when the question must be seen.
- The toasts go under the cards, so an answer can return one.

## Answers

- **The card closes on the click, before `onClick` runs.** If the answer can fail, catch the error and return the card again together with a toast, or the question is lost.
- `onClick` and `onClose` return an `IMessage` like any other callback: `navigate`, `showModal`, `showToast` ([actions.md](../react/actions.md)). What they throw the portal catches: the user gets the toast *Something went wrong* titled with the plugin's name, which does not say why, so return a toast of your own.
- **`onClose` means "no answer"**: the cross, Esc while the focus is in the card, or the end of `timeout`. It is not called after a button, after `closeNotificationCard`, for a replaced card, and when the plugin is switched off, hides itself with `PluginStatus.hide` or the page is reloaded — so nothing on the server may depend on it alone.
- At most **two** buttons: the expected answer first, as the `primary` one. A third is not drawn.

## Every open tab shows its own

Each browser tab runs its own copy of the plugin, so the same call rings in all of them. When the plugin learns that the question is answered — here, in another tab, or the caller hung up — it takes the card back with `closeNotificationCard(id)`; an `id` that is not on the screen is ignored, so it is safe to call always. Take the `id` from your server's record, not from a counter.

## Where to ask from

The portal does not call the plugin when something happens on your server, and class-side code cannot show a card on its own: it takes a returned `IMessage` or a component. So the check runs in a component that is on the screen — an [`ArticleWidget`](../items/article-widget-item.md) or an [`ArticleButton`](../items/article-button-item.md) in the sidebar, or the plugin's own page — in an effect whose cleanup stops its timer or connection. Render the watcher below inside a component that draws something: on its own it would hold the widget's slot empty. The sidebar is mounted anew in every section, so what is already on the screen is remembered at module scope; the card itself stays while the user moves around the portal.

```tsx
const incomingCall = (call: ICall): INotificationCard => ({
  id: call.id,
  avatar: call.callerAvatar ?? "",             // "" draws the initials from the title
  title: tf("calls.incoming", { name: call.callerName }),
  text: t("calls.video"),
  buttons: [
    {
      label: t("calls.accept"),
      primary: true,
      onClick: () => ({
        actions: [Actions.navigate],
        navigatePath: `/p/my-plugin-calls?call=${encodeURIComponent(call.id)}`,
      }),
    },
    { label: t("calls.decline"), onClick: () => declineCall(call.id) },
  ],
  timeout: 30_000,
  onClose: () => declineCall(call.id),
});

let shown: string | undefined;

const CallWatcher = () => {
  const api = usePluginAPI();
  const { showNotificationCard, closeNotificationCard } = usePluginActions();

  useEffect(() => {
    const check = async () => {
      const call = await loadIncomingCall(api).catch(() => undefined);
      if (call === undefined || call?.id === shown) return;   // the request failed, or nothing has changed

      if (shown) closeNotificationCard(shown);
      if (call) showNotificationCard(incomingCall(call));
      shown = call?.id;
    };

    check();
    const timer = setInterval(check, 5_000);
    return () => clearInterval(timer);
  }, []);

  return null;
};
```

## What it looks like

- `title` and `text` take two lines each and are cut after that. Both are **plain text**: strip the HTML of a message first.
- The picture is a 40×40 `icon` from `assets/`, or `avatar`, a URL drawn as a circle, where `""` gives the initials from `title`. Without both it is the plugin's logo. An icon is **not recolored**, so it has to read on the light and the dark theme.
- A card that cannot be drawn, with an object where a text goes, is left out, with a console line `[Plugin: <name>] …`.
- The card makes no sound and shows no browser notification, and it does not take the focus: a screen reader announces it, and the keyboard reaches it with Tab.
