# Theme

An interface theme of the plugin's own — the portal in sepia, in a brand's colors, in a high-contrast dark — drawn over the portal's light or dark theme.

| | |
|---|---|
| Types | `IThemeItem`, `IThemePalette`, `IThemePlugin`, the `ThemeBase` enum — in the installed SDK (`dist/interfaces/items/IThemeItem.d.ts`, `dist/interfaces/plugins/IThemePlugin.d.ts`, `dist/enums/Theme.d.ts`); the docs have no page for them yet |
| The loader reads | `getThemeItems()`, keyed by `key` |
| Role filter | none — a theme goes to everyone the plugin is offered to; a personal plugin's theme to its owner only |
| Surface | a card on the Interface theme tab of the profile; for a plugin installed for the whole portal, also a preview tab in Customization → Appearance. No `component` |
| `useCurrentFile()` | — (nothing renders) |
| Redraw after a change | `Actions.updateStatus` — the scope has no `update…Items` action |

## Fields

- `key` — unique within the plugin, no prefix needed: the portal keeps the user's choice as the plugin name and the key together, so two plugins never collide. That choice lives with the account, so **renaming a key moves every account that picked it back to `base`**.
- `label` — the name on the card and on the preview tab; translate it with `t()` like any label. A theme without one gets no card.
- `base` — `ThemeBase.light` or `ThemeBase.dark`: the portal theme the plugin theme is drawn over. Everything the palette does not repaint comes from it — images, logos, the accent colors of the color scheme the portal administrator chose, the status colors of errors and warnings, shadows and translucent shades. Any other value gets no card.
- `palette` — the colors by role. A role is a color of the base theme, not a kind of element: the portal paints everything the base paints in that color with the palette's color instead, so two things that share a color in the base share it here too. A role left out keeps the base's color. A value is a CSS color the browser accepts (`#2e3440`, `rgb(46 52 64)`, `oklch(...)`); anything else is skipped, as is a field that is no role.

| Role | Light base | Dark base |
|---|---|---|
| `background` | pages, dialogs, menus and panels | the same |
| `sidebar` | the sidebar, the header, other secondary surfaces | the same |
| `hover` | a hovered row or item; checked rows, tiles and list items | the same |
| `control` | pressed items, some filled controls, the open item of the sidebar | pressed items, some filled controls, filled buttons |
| `divider` | lines between rows and sections, filled buttons | lines between rows and sections, the borders of fields, buttons and checkboxes |
| `border` | the borders of fields, cards and checkboxes | placeholders, disabled text, the border of a hovered field |
| `text` | the main text | the same |
| `textSecondary` | descriptions, table columns | the same, and most icons |
| `icon` | icons | a few details only, such as a guest's avatar |
| `muted` | captions, secondary descriptions, placeholders, disabled items | captions, secondary descriptions |

So a dark theme whose icons stay pale has set `icon` where it meant `textSecondary`, and a light theme whose buttons did not change has left out `divider`. Pick the colors against the base, then check both a list and a form.

## When the portal reads the map

After `onLoadCallback`, after each settings value it hands the plugin through `setAdminPluginSettingsValue`, after a save of the React settings page, and on every `Actions.updateStatus` the plugin returns. So a palette may come from the plugin's own settings ("pick your brand color"): build the items from the stored value. A save through the declarative `Actions.saveSettings` is not followed by a read — return `Actions.updateStatus` with it, and whenever else a theme changes.

## Where it shows and where it does not

The user picks the theme on the Interface theme tab of their profile, among the portal's own themes, ordered by plugin name; the card is drawn in the theme's palette. A plugin installed for the whole portal also gets a preview tab in Customization → Appearance, next to Light and Dark, so the administrator sees how the color scheme looks in it; that tab only previews, it sets the theme for nobody.

Once picked, the theme repaints the whole portal for that user, on every device they sign in from. It is not drawn on the sign-in page, in the document editor or in the content of the AI sections, which always show `base`, nor in a frame of the Embed SDK, which shows the theme its host asks for. While the plugin is disabled, removed or not offered to the user, the user sees `base`.

A portal before 4.1 has no plugin themes: it skips the scope without a word, and the plugin's other scopes work as before.

## Example

```ts
import { IThemeItem, ThemeBase } from "@onlyoffice/docspace-plugin-sdk";

export const sepia = (): IThemeItem => ({
  key: "sepia",
  label: t("themes.sepia"),
  base: ThemeBase.light,
  palette: {
    background: "#f4ecd8",
    sidebar: "#eadec2",
    hover: "#e4d6b6",
    control: "#dbcaa5",
    divider: "#d6c49e",
    border: "#beaa82",
    text: "#433422",
    textSecondary: "#7c684e",
    icon: "#8c7658",
    muted: "#aa9676",
  },
});
// in onLoadCallback: this.addThemeItem(sepia());
```
