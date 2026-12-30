/*
 * (c) Copyright Ascensio System SIA 2026
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/*
 * What each scope adds to the generated code beyond what contract.mjs expresses. Adding a
 * scope means an entry in both. Per scope, all optional: `types` extra SDK type imports,
 * `members` class members for the scopes that keep no item map, `extraMethods` methods
 * beyond adder/getter/updater, `icons` asset file names, `note` the surprise written into
 * the registration TODO. The `note` strings are generated output - keep them stable.
 */

import { SCOPE_CONTRACT } from "../contract.mjs";

const BASE_SDK_TYPES = ["IPlugin", "PluginStatus", "PluginLocale"];

export const SCOPE_SPECS = {
  // The portal's base URLs for class-side callbacks; a component has usePluginAPI() instead.
  API: {
    members: `  origin = "";

  proxy = "";

  prefix = "";

  setOrigin = (origin: string): void => {
    this.origin = origin;
  };

  getOrigin = (): string => this.origin;

  setProxy = (proxy: string): void => {
    this.proxy = proxy;
  };

  getProxy = (): string => this.proxy;

  setPrefix = (prefix: string): void => {
    this.prefix = prefix;
  };

  getPrefix = (): string => this.prefix;

  setAPI = (origin: string, proxy: string, prefix: string): void => {
    this.origin = origin;
    this.proxy = proxy;
    this.prefix = prefix;
  };

  getAPI = (): { origin: string; proxy: string; prefix: string } => ({
    origin: this.origin,
    proxy: this.proxy,
    prefix: this.prefix,
  });
`,
  },

  Settings: {
    types: ["ISettings"],

    members: `  adminPluginSettings: ISettings | null = null;

  setAdminPluginSettings = (settings: ISettings | null): void => {
    this.adminPluginSettings = settings;
  };

  // The portal hands the stored settings back as the raw string the plugin saved, and
  // it arrives *after* installation. A component reads them with usePluginSettings()
  // instead; this exists for class-side callbacks that need them, so parse defensively.
  // Not named "settings": a class field named after a manifest field is overwritten at load.
  storedSettings: Record<string, unknown> | null = null;

  setAdminPluginSettingsValue = (settings: string | null): void => {
    try {
      this.storedSettings = settings ? JSON.parse(settings) : null;
    } catch {
      // Malformed stored settings are dropped rather than breaking installation.
      this.storedSettings = null;
    }
  };

  getAdminPluginSettings = (): ISettings | null => this.adminPluginSettings;
`,

    note: "call this.setAdminPluginSettings({ component: SettingsPage }) here, where SettingsPage reads settings.load() - synchronous, null until the first save - in a lazy useState initialiser and saves through settings.setSaveButton(...) - whose isDisabled, like any field's hasError, is gated on what the user changed and not on validity alone, or the aside opens with Save lit over a form nobody edited; its onClick catches the save and returns a showToast IMessage on both branches, since the aside closes on a failed save exactly as on a stored one and nothing else reports it",
  },

  ContextMenu: {
    // The only scope whose loader interface also exposes the keys of its map.
    extraMethods: ({ field }) => `  getContextMenuItemsKeys = (): string[] => Array.from(this.${field}.keys());
`,

    icons: ["icon-16.svg"],

    note: "the host reads usersTypes (plural) here, and fileExt/fileType decide which rows the item appears on; contactTypes (ContactType.member, guest, group) puts it into the menus of people and groups in Contacts on portal 4.1, with fileType: [] when it is only for them - an older portal shows it for every file otherwise; a modal opened from onItemClick gets no current file, so capture the id in the closure",
  },

  InfoPanel: {
    note: "component is a React component rendered as the tab; it reads the selected file with useCurrentFile() and fetches in a useEffect, so no onLoad and no body",
  },

  MainButton: {
    icons: ["icon-16.svg"],

    note: "the host reads usersType (singular) here - the plural spelling is silently ignored",
  },

  ProfileMenu: {
    icons: ["icon-16.svg"],

    note: "onClick is mandatory here and takes no arguments; the host reads usersType (singular)",
  },

  EventListener: {
    note: "eventHandler takes no arguments and fires when the portal opens the dialog for that operation, not when it completes - nothing exists yet to announce, so keep the returned message to item updates",
  },

  File: {
    icons: ["icon-32.svg", "icon-96.svg"],

    note: "the map is keyed by extension, so claiming one that another plugin also claims means the last plugin loaded wins",
  },

  PostMessage: {
    types: ["IPostMessageCallbackMessage"],

    members: `  postMessageCallback: (message: IPostMessageCallbackMessage) => void = () => {};

  setPostMessageCallback = (callback: (message: IPostMessageCallbackMessage) => void): void => {
    this.postMessageCallback = callback;
  };

  getPostMessageCallback = (): ((message: IPostMessageCallbackMessage) => void) =>
    this.postMessageCallback;
`,
  },

  ArticleButton: {
    note: "component renders into a hard 32x32 slot with overflow hidden - an IconButton from the kit, nothing wider; the whole portal shows at most five across all plugins",
  },

  ArticleNavigation: {
    icons: ["icon-20.svg"],

    note: "key is the last segment of the page URL, so it must be unique across every installed plugin: /p/<key> in Files, /accounts/p/<key>, /portal-settings/p/<key> or /developer-tools/p/<key> in the other sections, and navigate() takes the whole path; appears pins the entry to Section.Files / Accounts / Settings, and only an appears that lists Section.DeveloperTools puts it in Developer Tools; the component is a whole page - lay it out with the kit's Heading and Text",
  },

  DashboardWidget: {
    note: "component is a full-width block on the Home page under its title and description, with no frame of the portal's own and no current file; usersTypes, users and groups decide who sees it, devices are not read; a portal before 4.1 skips the scope",
  },

  ProfileTab: {
    note: "key becomes the tab address (/profile/p/<key>) and label the tab name; the tab goes after the portal's own on the signed-in user's profile page, ordered by plugin name, and component fills the width under the tab bar with no current file; usersTypes, devices, users and groups decide who sees it; a portal before 4.1 skips the scope",
  },

  ProfileField: {
    note: "each item is a row of the profile card after the portal's own rows: label in the label column (optional), component in the value column - about 350px wide, vertically centered; on a narrow profile the row becomes a card with the label above; useCurrentUser() is the profile owner; usersTypes, devices, users and groups decide who sees it; a portal before 4.1 skips the scope",
  },

  InfoPanelWidget: {
    note: "component is a block under the item's title in the info panel, on every portal tab or only on those listed in tabs (info_members, info_history, info_details, info_share, info_metadata), never on a plugin tab, its own included, scrolling with the tab's content - 360px wide, up to 760px when the person widens the panel, so lay it out fluidly; useCurrentFile() is the selection, live, and the component returns null when it has nothing to show for it; filesType, filesExsts, roomType, itemSecurity and itemId pick the selections as on an InfoPanel tab; contactTypes (ContactType.member, guest, group) shows it under the name of a person or a group in Contacts instead, or as well when filesType is listed too, and there usePluginRuntime().currentContact is the selection; widgets of several plugins stack by plugin name; none for several items, in Trash, on the root folder, on a room template, an agent or an agent template, a private item or in a private room, for an item opened through an expired external link or a room whose external link still asks for its password; usersTypes, devices, users and groups decide who sees it; a portal before 4.1 skips the scope",
  },

  Theme: {
    note: "key, with the plugin name before it, is what the account keeps once the user picks the theme, so renaming it drops that choice; base (ThemeBase.light or ThemeBase.dark) is the portal theme drawn under it, and every role the palette leaves out, images and logos included, comes from base; a palette value is a CSS color, anything else is skipped; the theme is a card on the Interface theme tab of the profile for everyone the plugin is offered to, no usersTypes or devices; the portal reads the map again on Actions.updateStatus, so a palette built from settings returns updateStatus after it changes; a portal before 4.1 skips the scope",
  },

  SettingsTab: {
    note: "section (a SettingsSection value: Customization, Security, Backup, Integration or AI) picks the one settings section the tab goes to, after the section's own tabs; key becomes the tab address (/portal-settings/<section>/p/<key>) and label the tab name; component fills the section under the tab bar with no current file and saves through a button of its own; the settings are open to the owner and full admins only, and usersTypes, devices, users and groups narrow it within them; a personal plugin adds no settings tabs; a portal before 4.1 skips the scope",
  },

  ArticleBadge: {
    note: "section (files, rooms, forms or ai-hub) picks the sidebar section whose badge gets the messages, label is the heading above them in its panel; count is added to the section's number of new files and hides the item at 0, so keep it equal to what notifications.onLoad returns; rooms is optional, a plain object { [roomId]: number } with numbers for the rooms in the list, and the messages of such a room carry its roomId; onLoad runs every time the panel opens and returns { notifications: [{ id, date, title }] } - let a failed request throw, the portal shows the error; notifications.onMarkAsRead puts count back to 0 with updateArticleBadgeItem and returns Actions.updateArticleBadgeItems; messages on the plugin's own sidebar entry are badge and notifications of an ArticleNavigation item, not this scope; usersTypes, devices, users and groups decide who sees them; a portal before 4.1 skips the scope",
  },

  ItemBadge: {
    note: "rooms is a plain object with the badges by room ID, not a Map or an array: { [roomId]: { icon, tooltip, label, onClick } }; icon (a file from assets/, drawn in one color by its shape) and tooltip (what the badge says) are required, a badge without either is not drawn; label is a number or a word after the icon, tiles leave out a word and phones both, so pass a count as a number and repeat the label in tooltip; onClick is optional and returns an IMessage, without it the badge is only a mark; one badge shows per room, the others open from +N; a badge is a state, unread messages go to ArticleBadge; rooms only, no files or folders, and none on private rooms, room templates, archived rooms and in AI Chat; after a change pass the whole rooms object to updateItemBadgeItem and return Actions.updateItemBadgeItems; usersTypes, devices, users and groups decide who sees them; a portal before 4.1 skips the scope",
  },

  FilesSelector: {
    icons: ["icon-16.svg"],

    note: "a section after the portal's own in the window where the user picks a folder to copy files to, and in no other window of the portal (a files selector the plugin opens takes sections of its own in selectorProps.props.sections); getItems({ folderId, search, startIndex }) returns { items: [{ id, label }], hasNextPage }, folderId is undefined at the top level, search filters the open folder and startIndex is the number of rows already loaded; a file goes in with itemType \"file\" and is shown for reference only; isSubmitDisabled marks a folder that only leads to others; onCreateFolder is optional and returns the new folder, without it there is no New folder row; onCopy gets the ids of the portal's files and folders and the plugin copies them itself, the window closes once it resolves; throw an Error with a text for the user from any of the three, the portal shows it as a toast; a long copy is started without waiting for it and returns Actions.addFloatingOperationsButton; icon is drawn at 16x16, fill=\"currentColor\" takes the color of the portal's own sections; usersTypes, devices, users and groups decide who sees it; a portal before 4.1 skips the scope",
  },

  ArticleWidget: {
    types: ["IArticleWidgetItem"],

    icons: ["icon-16.svg"],

    members: `  articleWidgetItem: IArticleWidgetItem | null = null;

  setArticleWidgetItem = (item: IArticleWidgetItem | null): void => {
    this.articleWidgetItem = item;
  };

  getArticleWidgetItem = (): IArticleWidgetItem | null => this.articleWidgetItem;
`,

    note: "call this.setArticleWidgetItem({ component: Widget, icon: \"icon-16.svg\" }) here; Widget fills a 211px-wide slot at the top of the sidebar of each section in appears (Files, Accounts, Settings, DeveloperTools; the first three when left out), and in a collapsed sidebar a dropdown of the same width opened from the item's icon (an SVG asset with a viewBox, drawn at 16x16 with every path and circle filled in the sidebar's color while other shapes keep theirs, so filled paths and circles only, never outlines; without an icon the collapsed sidebar shows no widget), and each section shows one widget - that of the first plugin by name whose appears, usersTypes, devices, users and groups let it through; the sidebar remounts per section, so state that must outlive it (a typed query) lives at module scope, and the widget reaches the plugin's own page with usePluginActions().navigate() on Enter, not on every change - a move to another page closes the collapsed dropdown and the phone drawer; a portal before 4.1 skips the scope",
  },
};

/** camelCased scope name, for where a scope has to appear inside an identifier. */
export const camelCase = (name) => `${name.charAt(0).toLowerCase()}${name.slice(1)}`;

/** The scopes one plugin declares, paired with their contract and spec, plus the derived lists. */
export const selectScopes = (scopeNames) => {
  const all = scopeNames.map((name) => ({ name, contract: SCOPE_CONTRACT[name], spec: SCOPE_SPECS[name] }));
  const itemMapScopes = all.filter(({ contract }) => contract.field);

  const sdkTypes = new Set(BASE_SDK_TYPES);
  for (const { contract, spec } of all) {
    sdkTypes.add(contract.iface);
    if (contract.item) sdkTypes.add(contract.item);
    for (const type of spec.types ?? []) sdkTypes.add(type);
  }

  return {
    all,
    itemMapScopes,
    implementedInterfaces: ["IPlugin", ...all.map(({ contract }) => contract.iface)],
    sdkTypes: [...sdkTypes].sort(),
    itemIconFiles: [...new Set(all.flatMap(({ spec }) => spec.icons ?? []))],
  };
};
