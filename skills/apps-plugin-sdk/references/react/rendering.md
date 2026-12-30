# How the portal renders a plugin component

How a plugin component is rendered and what it can reach. Verified against the ONLYOFFICE Apps client this skill targets; where the SDK's types and the host's behaviour differ, both are stated.

What a component can reach is on the pages beside this one — [hooks.md](hooks.md), [actions.md](actions.md), [api.md](api.md) — and the settings client is on [settings-plugin.md](../plugins/settings-plugin.md#the-settings-client). Four neighbours carry the rest: the surfaces the **host** draws each have a page — [modal-dialog.md](../components/modal-dialog.md), [selector.md](../components/selector.md), [create-dialog.md](../components/create-dialog.md), [media-viewer.md](../components/media-viewer.md), [floating-operations-button.md](../components/floating-operations-button.md); the kit's own components are in [ui-kit.md](../ui-kit.md); theme variables, the portal's measurements and how a stylesheet gets scoped in [styles.md](../styles.md); what a third-party package costs inside the portal's window in [dependencies.md](../dependencies.md).

## Where components render

The portal wraps the component in the runtime provider and an error boundary and mounts it in its own React tree — same React, theme and direction as the page. What each surface gives the component is on its page:

| Prop | Surface | Its page |
|---|---|---|
| `IArticleNavigationItem.component` | a full page at `/p/<key>` (under the section's path) | [article-navigation-item.md](../items/article-navigation-item.md#where-it-renders) |
| `IInfoPanelItem.component` | body of an info panel tab | [info-panel-item.md](../items/info-panel-item.md) |
| `IArticleButtonItem.component` | a 32×32 slot in the sidebar, `overflow: hidden` | [article-button-item.md](../items/article-button-item.md) |
| `IDashboardWidgetItem.component` | a full-width block on the Home page, under its title | [dashboard-widget-item.md](../items/dashboard-widget-item.md#where-it-renders) |
| `IProfileTabItem.component` | the profile page under its tab bar, the full width of the page | [profile-tab-item.md](../items/profile-tab-item.md#where-it-renders) |
| `IProfileFieldItem.component` | the value column of a profile card row, about 350px | [profile-field-item.md](../items/profile-field-item.md#where-it-renders) |
| `IInfoPanelWidgetItem.component` | a block under the item's title in the info panel, on every portal tab or only on those listed in `tabs`, or under the name of a person or a group in Contacts, 360px wide by default | [info-panel-widget-item.md](../items/info-panel-widget-item.md#where-it-renders) |
| `ISettingsTabItem.component` | a section of the portal settings under its tab bar, the full width of the section | [settings-tab-item.md](../items/settings-tab-item.md#where-it-renders) |
| `IArticleWidgetItem.component` | the slot at the top of a section's sidebar, under the logo or the Back arrow, 211px wide; collapsed, a dropdown of the same width opened from its `icon` | [article-widget-item.md](../items/article-widget-item.md#where-it-renders) |
| `IModalDialog.dialogBodyComponent` | body of a modal or aside | [modal-dialog.md](../components/modal-dialog.md) |
| `IMediaViewer.component` | the whole viewport, behind the viewer's chrome | [media-viewer.md](../components/media-viewer.md) |
| `ISettings.component` | the plugin's settings aside | [settings-plugin.md](../plugins/settings-plugin.md#registering-the-page) |

`component` is the component itself, never an element (`component: Panel`, not `<Panel />`). Components receive **no props** — everything comes from hooks, module scope or closures.

## Errors, loading, language, styling

- **Errors are contained and silent.** A throw while rendering, or synchronously inside an effect, is caught by the portal's error boundary: the component renders as **nothing**, with one console line `[Plugin: <name>] <error>`, until it mounts again — in an info panel tab or widget or the media viewer as soon as the current file or contact changes, elsewhere when the surface is reopened. A **rejected promise** — an awaited request in an effect that fails — is not something the boundary sees: the component stays on whatever it last rendered, usually its skeleton, and the console shows only *Uncaught (in promise)*. A blank surface and one stuck loading are both bugs of the plugin; `catch` in the effect and show text instead. Rejections in event handlers are not caught either.
- **Loading is yours.** No `onLoad`: render a `RectangleSkeleton`/`Loader` while the effect runs, and do not try to pre-load in `onLoadCallback` ([portal.md](../portal.md#what-actually-breaks-the-portal)).
- **Language.** Components call `t()` at render time. A language change reloads the whole plugin as a fresh module, so no labels need rebuilding — but module-scope timers and listeners survive the reload and pile up ([plugin.md](../plugins/plugin.md#localisation)).
- **Styling.** Three sources in order — a kit prop, an inline `style`, a stylesheet for what inline `style` cannot express. A `.css` import becomes `plugin.css`, injected into the portal's **own document, unscoped**, so it is a `.module.css` or it is scoped by hand; colors come from the portal's variables, never a literal. All of it, with the conventions and the specificity rules, is in [styles.md](../styles.md).
