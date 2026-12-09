# SettingsTab

A tab of the plugin's own in a section of the portal settings, next to the portal's own tabs there — a data loss rule beside Security's login history, an offsite copy beside Backup's schedules, a CRM link beside Integration's services. Admins look for a policy or a connection where the portal keeps its own, so a feature that belongs to one of those sections goes there. Options of the plugin itself are its [Settings](../plugins/settings-plugin.md) aside; a screen of the plugin's own in the settings is an [ArticleNavigation](article-navigation-item.md) entry under `Section.Settings`.

| | |
|---|---|
| Types | `ISettingsTabItem`, `ISettingsTabPlugin`, `SettingsSection` — in the installed SDK (`dist/interfaces/items/ISettingsTabItem.d.ts`, `dist/interfaces/plugins/ISettingsTabPlugin.d.ts`, `dist/enums/SettingsSection.d.ts`); the docs have no page for them yet |
| The loader reads | `getSettingsTabItems()`, keyed by `key` |
| Role filter | `usersTypes` — [the filter field trap](common-fields.md#the-filter-field-trap) |
| Device filter | `devices` |
| People and groups filter | `users`, `groups` — as on [ArticleNavigation](article-navigation-item.md#showing-the-entry-to-some-people-only) |
| Surface | the settings section under its tab bar, `component` |
| `useCurrentFile()` | `null`; `useCurrentUser()` is the signed-in admin |
| Redraw after a change | `updateSettingsTabItems` ([actions.md](../react/actions.md#changing-an-item-from-a-component)) |

## Fields

Each field, with its type and a line, is in the installed SDK's `ISettingsTabItem`; what the portal does beyond it:

- `section` is a `SettingsSection` value and picks the one section the tab goes to; a plugin with tabs in two sections registers two items. The sections, and the address each tab gets:

  | `SettingsSection` | Section | Tab address |
  |---|---|---|
  | `Customization` | Customization | `/portal-settings/customization/p/<key>` |
  | `Security` | Security | `/portal-settings/security/p/<key>` |
  | `Backup` | Backup | `/portal-settings/backup/p/<key>` |
  | `Integration` | Integration | `/portal-settings/integration/p/<key>` |
  | `AI` | AI settings | `/portal-settings/ai-settings/p/<key>` |

  These are the sections that already have tabs. The other settings pages take none, the workspace deletion page included: it holds the owner's irreversible actions, and a plugin's interface has no place beside them.
- `key` is the last part of the tab's address. The portal encodes it there, so any key opens its tab, but keep to letters, digits and hyphens: the address stays readable, and `navigate()` of the plugin's own needs no `encodeURIComponent`. The `p/` keeps plugin tabs apart from the portal's own, so a key that holds a portal tab's name (`my-plugin-general`) still opens the plugin's tab; keys still clash with other plugins' ([common-fields.md](common-fields.md#item-keys-are-portal-wide)).
- `label` is the tab name and the browser tab title while the tab is open, shown as is: the plugin translates it itself.
- The filters are applied when the tab is registered, like every item's — a changed list takes `updateSettingsTabItems` (or the settings save that re-registers the plugin) to take effect. The portal settings are open to the owner and full admins only, so `usersTypes` narrows the tab within them — `[UserRole.owner]` hides it from full admins; it never reaches anyone the section itself is closed to.
- A plugin installed by a user for themselves (a personal plugin) adds no settings tabs: the settings belong to the workspace.

A portal before 4.1 has no plugin tabs in the settings: it skips the scope without a word, and the plugin's other scopes work as before.

## Where it renders

After the section's own tabs, ordered by plugin name. The component fills the section under the tab bar (984px at a 1280px viewport) and the page scrolls as a whole, so the tab sets no height of its own; on a phone the tab bar scrolls sideways to the open tab. The portal draws nothing around the component; its root spans the section's width even without a width of its own, so cap long lines with a `maxWidth` rather than a fixed width. It starts under the bar as the portal's own tabs do, so the tab adds no top margin of its own.

A link straight to the tab works: while the plugins are still loading the section shows its skeleton (up to ten seconds), then opens the tab. A `p/` address no tab owns — the plugin disabled, a filter that leaves the user out, a key renamed — sends the user to the section's first tab, and so does disabling the plugin while its tab is open. `navigate("/portal-settings/security/p/<key>")` from anywhere opens the tab.

The component is wrapped like any other ([rendering.md](../react/rendering.md#where-components-render)): a throw blanks this tab only, and a request is the component's own, in an effect, with a skeleton while it runs. A form on the tab saves through its own button and reports the result with a toast; the section has no Save of its own for it.

## Example

```ts
export const dlpRulesTab = (): ISettingsTabItem => ({
  key: "my-plugin-dlp-rules",
  label: t("dlp.tab"),
  section: SettingsSection.Security,
  component: DlpRulesTab,
});
// in onLoadCallback: this.addSettingsTabItem(dlpRulesTab());
```

A tab about the user's own preferences belongs on the profile instead: [ProfileTab](profile-tab-item.md).
