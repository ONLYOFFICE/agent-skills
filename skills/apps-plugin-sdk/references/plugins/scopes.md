# Target surface: SDK ↔ portal

The SDK decides what **compiles**, the portal decides what **runs**. A scope that exists in the SDK but not in the portal produces a plugin that installs cleanly and does nothing — the worst failure mode, because nothing reports it. Everything in these references is written against one pair:

| | Version |
|---|---|
| SDK | `@onlyoffice/docspace-plugin-sdk` **`^3.0.0`** |
| Portal | ONLYOFFICE Apps **4.0** |
| React | **19** — supplied by the portal; the plugin declares it for types and the JSX runtime |
| UI kit | `@onlyoffice/apps-ui-kit` — supplied by the portal at load time, never bundled |

The skill tracks a portal release, not a range, and carries no history. A plugin cannot express a minimum portal version anyway — `minDocSpaceVersion` in `config.json` is written by the packer from the installed SDK.

**SDK 3 vs SDK 2.** SDK 2 described UI as data (`IBox` trees, `onLoad`, `updateProps`); SDK 3 hands the portal a **React component** (`component`, `dialogBodyComponent`) rendered in the portal's own tree, adds the `ArticleNavigation` scope, and turns the bundle into an **ES module** with a default export and `"runtime": "module"` in the manifest. The old fields still render, marked deprecated — the list is in [plugin.md](plugin.md#deprecated--do-not-use-in-new-code), reading old plugins in [sdk-2-plugins.md](../sdk-2-plugins.md).

## The twenty-one scopes

[`IPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IPlugin.md) is not a scope — it is the mandatory base every plugin implements ([plugin.md](plugin.md)). Declare a scope in `package.json:scopes` **and** implement its interface, or nothing happens. Each scope links to its page here, each interface to its docs page, where its members and signatures are ([index](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins.md)); the last three columns are what those pages do not put side by side.

| Scope | Interface | What the portal calls | Items keyed by | Renders a React component |
|---|---|---|---|---|
| [`API`](api-plugin.md) | [`IApiPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IApiPlugin.md) | `setAPI` (`getAPI` is the plugin's own) | — | — |
| [`Settings`](settings-plugin.md) | [`ISettingsPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/ISettingsPlugin.md) | `setAdminPluginSettingsValue`; `getAdminPluginSettings` once each time the settings aside opens | — | `ISettings.component` |
| [`ContextMenu`](../items/context-menu-item.md) | [`IContextMenuPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IContextMenuPlugin.md) | `getContextMenuItems` | `key` | — (a click may open a modal) |
| [`InfoPanel`](../items/info-panel-item.md) | [`IInfoPanelPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IInfoPanelPlugin.md) | `getInfoPanelItems` | `key` | `component` |
| [`MainButton`](../items/main-button-item.md) | [`IMainButtonPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IMainButtonPlugin.md) | `getMainButtonItems` | `key` | — |
| [`ProfileMenu`](../items/profile-menu-item.md) | [`IProfileMenuPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IProfileMenuPlugin.md) | `getProfileMenuItems` | `key` | — |
| [`EventListener`](../items/event-listener-item.md) | [`IEventListenerPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IEventListenerPlugin.md) | `getEventListenerItems` | `key` | — |
| [`File`](../items/file-item.md) | [`IFilePlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IFilePlugin.md) | `getFileItems` | `extension` | — (a click may open a modal or viewer) |
| [`ArticleButton`](../items/article-button-item.md) | [`IArticleButtonPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IArticleButtonPlugin.md) | `getArticleButtonItems` | `key` | `component` |
| [`ArticleNavigation`](../items/article-navigation-item.md) | [`IArticleNavigationPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IArticleNavigationPlugin.md) | `getArticleNavigationItems` | `key` | `component` |
| [`DashboardWidget`](../items/dashboard-widget-item.md) — portal 4.1; an older portal skips it | `IDashboardWidgetPlugin` (in the installed SDK; no docs page yet) | `getDashboardWidgetItems` | `key` | `component` |
| [`ArticleWidget`](../items/article-widget-item.md) — portal 4.1; an older portal skips it | `IArticleWidgetPlugin` (in the installed SDK; no docs page yet) | `getArticleWidgetItem` | — (one item per plugin) | `component` |
| [`ProfileTab`](../items/profile-tab-item.md) — portal 4.1; an older portal skips it | `IProfileTabPlugin` (in the installed SDK; no docs page yet) | `getProfileTabItems` | `key` | `component` |
| [`ProfileField`](../items/profile-field-item.md) — portal 4.1; an older portal skips it | `IProfileFieldPlugin` (in the installed SDK; no docs page yet) | `getProfileFieldItems` | `key` | `component` |
| [`InfoPanelWidget`](../items/info-panel-widget-item.md) — portal 4.1; an older portal skips it | `IInfoPanelWidgetPlugin` (in the installed SDK; no docs page yet) | `getInfoPanelWidgetItems` | `key` | `component` |
| [`Theme`](../items/theme-item.md) — portal 4.1; an older portal skips it | `IThemePlugin` (in the installed SDK; no docs page yet) | `getThemeItems` | `key`, which the portal pairs with the plugin name | — (a palette over the light or dark theme) |
| [`SettingsTab`](../items/settings-tab-item.md) — portal 4.1; an older portal skips it | `ISettingsTabPlugin` (in the installed SDK; no docs page yet) | `getSettingsTabItems` | `key` | `component` |
| [`ArticleBadge`](../items/article-badge-item.md) — portal 4.1; an older portal skips it | `IArticleBadgePlugin` (in the installed SDK; no docs page yet) | `getArticleBadgeItems` | `key` | — (messages the portal draws) |
| [`ItemBadge`](../items/item-badge-item.md) — portal 4.1; an older portal skips it | `IItemBadgePlugin` (in the installed SDK; no docs page yet) | `getItemBadgeItems` | `key` | — (a chip the portal draws) |
| [`FilesSelector`](../items/files-selector-item.md) — portal 4.1; an older portal skips it | `IFilesSelectorPlugin` (in the installed SDK; no docs page yet) | `getFilesSelectorItems` | `key` | — (a list the portal draws) |
| [`PostMessage`](post-message-plugin.md) | [`IPostMessagePlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IPostMessagePlugin.md) | `setPostMessageCallback` | — | — |

## The item scopes share one shape

**Item-map scopes** — ContextMenu, InfoPanel, MainButton, ProfileMenu, EventListener, File, ArticleButton, ArticleNavigation, DashboardWidget, ProfileTab, ProfileField, InfoPanelWidget, Theme, SettingsTab, ArticleBadge, ItemBadge, FilesSelector — share one shape: a `Map`, `add<Scope>Item`, `get<Scope>Items`, `update<Scope>Item` (plus `getContextMenuItemsKeys` for ContextMenu). Three exceptions: **EventListener** has no `update…Item` — re-add to replace; **Theme** has none either, and no `update…Items` action — `Actions.updateStatus` makes the portal read its map again; **File** keys its map by `extension`, not `key`. **ArticleWidget** is not one of them: the sidebar has one widget slot, so the plugin holds one item, as `Settings` does — `articleWidgetItem`, `setArticleWidgetItem`, `getArticleWidgetItem`. So the sixteen `I<Scope>Plugin` interfaces have no page of their own here: what the portal does with each scope is on its item's page, the fields on the docs pages those link, and what every item shares in [common-fields.md](../items/common-fields.md).

## Anything not in that table

**The editor is a different product.** Nothing in that table reaches inside an open document — the SDK exports no editor member at all. A plugin owns a file extension, opens its own viewer over a file, reads and writes its bytes through the REST API, and sends the user into the editor by opening its URL ([actions.md → Opening a document](../react/actions.md#opening-a-document-is-a-page-load)); a control in the editor's toolbar, or anything that changes what the editor draws, is an ONLYOFFICE Docs plugin or macro — a separate format with its own API, installed into the editor rather than the portal. "A button in the document" belongs there; "a button beside the document" is a `ContextMenu` or `InfoPanel` item here.

The table is the whole list. Nothing outside it may be generated or described as available — not a scope, interface or enum member — however plausible it sounds and however often it appears in material about the SDK. A name the SDK does not export is a loud build error; a name a newer SDK exports but no shipped portal handles compiles, uploads, enables and silently shows nothing. When a request has no scope here, say the target pair does not support it and offer the closest entry point — a whole screen → `ArticleNavigation`, a small persistent control → `ArticleButton`. `scripts/contract.mjs` enforces the same list in the scaffolder and the validator, and the validator's `sdk-drift` finding reports an installed SDK that diverges from it.
