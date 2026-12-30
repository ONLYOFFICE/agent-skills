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
 * The portal contract: what the loader calls on each scope, which values it compares
 * against, which payload every action needs, which packages the host supplies to a
 * module plugin. Deliberately *not* derived from the SDK - that says what compiles,
 * this says what a released portal runs. See references/plugins/scopes.md.
 */

export const SDK_PACKAGE = "@onlyoffice/docspace-plugin-sdk";
export const UI_KIT_PACKAGE = "@onlyoffice/apps-ui-kit";

export const SDK_REACT_ENTRY = `${SDK_PACKAGE}/react`;
const SDK_MAJOR = 3;

/** The `runtime` value that makes the portal `import()` the bundle and read its default export. */
export const MODULE_RUNTIME = "module";

/**
 * Bare specifiers the host rewrites to its own copies. Everything else must be bundled.
 * The SDK root is absent on purpose: enums and types, no module state.
 */
export const HOST_PROVIDED_SPECIFIERS = [
  "react",
  "react-dom",
  "react/jsx-runtime",
  SDK_REACT_ENTRY,
  UI_KIT_PACKAGE,
];

/**
 * What a plugin build must list as `external` - the same list. `react/jsx-dev-runtime` is not
 * on it: the portal dropped its shim, so a development build that imports it is refused.
 */
export const REQUIRED_EXTERNALS = HOST_PROVIDED_SPECIFIERS;

/**
 * Per scope: the interface, the members the loader calls, the item shape it reads, and the
 * action that makes it re-read the map. `required` are fields an item cannot do without;
 * `oneOf` alternatives of which exactly one must be present; `deprecated` fields the SDK
 * still accepts. Order here is the order scopes are listed in messages.
 */
export const SCOPE_CONTRACT = {
  API: { iface: "IApiPlugin", members: ["setAPI"] },
  Settings: {
    iface: "ISettingsPlugin",
    members: ["setAdminPluginSettingsValue", "getAdminPluginSettings"],
  },
  ContextMenu: {
    iface: "IContextMenuPlugin",
    item: "IContextMenuItem",
    field: "contextMenuItems",
    getter: "getContextMenuItems",
    adder: "addContextMenuItem",
    updater: "updateContextMenuItem",
    refresh: "updateContextMenuItems",
    key: "key",
    required: ["key", "label", "icon"],
    filter: "usersTypes",
  },
  InfoPanel: {
    iface: "IInfoPanelPlugin",
    item: "IInfoPanelItem",
    field: "infoPanelItems",
    getter: "getInfoPanelItems",
    adder: "addInfoPanelItem",
    updater: "updateInfoPanelItem",
    refresh: "updateInfoPanelItems",
    key: "key",
    required: ["key", "subMenu"],
    oneOf: ["component", "body"],
    deprecated: ["body", "onLoad"],
    filter: "usersTypes",
  },
  MainButton: {
    iface: "IMainButtonPlugin",
    item: "IMainButtonItem",
    field: "mainButtonItems",
    getter: "getMainButtonItems",
    adder: "addMainButtonItem",
    updater: "updateMainButtonItem",
    refresh: "updateMainButtonItems",
    key: "key",
    required: ["key", "label", "icon"],
    filter: "usersType",
  },
  ProfileMenu: {
    iface: "IProfileMenuPlugin",
    item: "IProfileMenuItem",
    field: "profileMenuItems",
    getter: "getProfileMenuItems",
    adder: "addProfileMenuItem",
    updater: "updateProfileMenuItem",
    refresh: "updateProfileMenuItems",
    key: "key",
    required: ["key", "label", "icon", "onClick"],
    filter: "usersType",
  },
  EventListener: {
    iface: "IEventListenerPlugin",
    item: "IEventListenerItem",
    field: "eventListenerItems",
    getter: "getEventListenerItems",
    adder: "addEventListenerItem",
    updater: null, // the SDK has none - re-adding overwrites by key
    refresh: "updateEventListenerItems",
    key: "key",
    required: ["key", "eventType", "eventHandler"],
    filter: "usersTypes",
  },
  File: {
    iface: "IFilePlugin",
    item: "IFileItem",
    field: "fileItems",
    getter: "getFileItems",
    adder: "addFileItem",
    updater: "updateFileItem",
    refresh: "updateFileItems",
    key: "extension",
    required: ["extension", "onClick"],
    filter: "usersType",
  },
  PostMessage: { iface: "IPostMessagePlugin", members: ["setPostMessageCallback"] },
  ArticleButton: {
    iface: "IArticleButtonPlugin",
    item: "IArticleButtonItem",
    field: "articleButtonItems",
    getter: "getArticleButtonItems",
    adder: "addArticleButtonItem",
    updater: "updateArticleButtonItem",
    refresh: "updateArticleButtonItems",
    key: "key",
    required: ["key"],
    oneOf: ["component", "body"],
    deprecated: ["body", "onLoad"],
    filter: "usersTypes",
  },
  ArticleNavigation: {
    iface: "IArticleNavigationPlugin",
    item: "IArticleNavigationItem",
    field: "articleNavigationItems",
    getter: "getArticleNavigationItems",
    adder: "addArticleNavigationItem",
    updater: "updateArticleNavigationItem",
    refresh: "updateArticleNavigationItems",
    key: "key",
    required: ["key", "label", "icon", "component"],
    filter: "usersTypes",
  },
  DashboardWidget: {
    iface: "IDashboardWidgetPlugin",
    item: "IDashboardWidgetItem",
    field: "dashboardWidgetItems",
    getter: "getDashboardWidgetItems",
    adder: "addDashboardWidgetItem",
    updater: "updateDashboardWidgetItem",
    refresh: "updateDashboardWidgetItems",
    key: "key",
    required: ["key", "component"],
    filter: "usersTypes",
  },
  ArticleWidget: {
    iface: "IArticleWidgetPlugin",
    members: ["getArticleWidgetItem"],
    item: "IArticleWidgetItem",
    required: ["component"],
    filter: "usersTypes",
  },
  ProfileTab: {
    iface: "IProfileTabPlugin",
    item: "IProfileTabItem",
    field: "profileTabItems",
    getter: "getProfileTabItems",
    adder: "addProfileTabItem",
    updater: "updateProfileTabItem",
    refresh: "updateProfileTabItems",
    key: "key",
    required: ["key", "label", "component"],
    filter: "usersTypes",
  },
  ProfileField: {
    iface: "IProfileFieldPlugin",
    item: "IProfileFieldItem",
    field: "profileFieldItems",
    getter: "getProfileFieldItems",
    adder: "addProfileFieldItem",
    updater: "updateProfileFieldItem",
    refresh: "updateProfileFieldItems",
    key: "key",
    required: ["key", "component"],
    filter: "usersTypes",
  },
  InfoPanelWidget: {
    iface: "IInfoPanelWidgetPlugin",
    item: "IInfoPanelWidgetItem",
    field: "infoPanelWidgetItems",
    getter: "getInfoPanelWidgetItems",
    adder: "addInfoPanelWidgetItem",
    updater: "updateInfoPanelWidgetItem",
    refresh: "updateInfoPanelWidgetItems",
    key: "key",
    required: ["key", "component"],
    filter: "usersTypes",
  },
  Theme: {
    iface: "IThemePlugin",
    item: "IThemeItem",
    field: "themeItems",
    getter: "getThemeItems",
    adder: "addThemeItem",
    updater: null,
    refresh: "updateStatus",
    key: "key",
    required: ["key", "label", "base", "palette"],
  },
  SettingsTab: {
    iface: "ISettingsTabPlugin",
    item: "ISettingsTabItem",
    field: "settingsTabItems",
    getter: "getSettingsTabItems",
    adder: "addSettingsTabItem",
    updater: "updateSettingsTabItem",
    refresh: "updateSettingsTabItems",
    key: "key",
    required: ["key", "label", "section", "component"],
    filter: "usersTypes",
  },
  ArticleBadge: {
    iface: "IArticleBadgePlugin",
    item: "IArticleBadgeItem",
    field: "articleBadgeItems",
    getter: "getArticleBadgeItems",
    adder: "addArticleBadgeItem",
    updater: "updateArticleBadgeItem",
    refresh: "updateArticleBadgeItems",
    key: "key",
    required: ["key", "section", "label", "count", "notifications"],
    filter: "usersTypes",
  },
  ItemBadge: {
    iface: "IItemBadgePlugin",
    item: "IItemBadgeItem",
    field: "itemBadgeItems",
    getter: "getItemBadgeItems",
    adder: "addItemBadgeItem",
    updater: "updateItemBadgeItem",
    refresh: "updateItemBadgeItems",
    key: "key",
    required: ["key", "rooms"],
    filter: "usersTypes",
  },
  FilesSelector: {
    iface: "IFilesSelectorPlugin",
    item: "IFilesSelectorItem",
    field: "filesSelectorItems",
    getter: "getFilesSelectorItems",
    adder: "addFilesSelectorItem",
    updater: "updateFilesSelectorItem",
    refresh: "updateFilesSelectorItems",
    key: "key",
    required: ["key", "label", "icon", "getItems", "onCopy"],
    filter: "usersTypes",
  },
};

export const SCOPES = Object.keys(SCOPE_CONTRACT);

/**
 * The sections an ArticleNavigation or ArticleWidget item may be pinned to with `appears`.
 * Developer Tools is opt-in: an item without `appears` stays in the other three.
 */
export const SECTIONS = ["Files", "Accounts", "Settings", "DeveloperTools"];

/** The settings sections a SettingsTab item may go to with `section`. */
export const SETTINGS_SECTIONS = ["Customization", "Security", "Backup", "Integration", "AI"];

/** The sidebar sections an ArticleBadge item may add its messages to with `section`. */
export const BADGE_SECTIONS = ["files", "rooms", "forms", "ai-hub"];

/** The people and groups of Contacts a ContextMenu or InfoPanelWidget item may list in `contactTypes`. */
export const CONTACT_TYPES = ["member", "guest", "group"];

/** The server's assetMaxCount. */
const MAX_ASSETS = 10;

/** Limits the server enforces on an upload; exceeding one rejects the archive. */
export const PORTAL_LIMITS = {
  maxFileBytes: 5 * 1024 * 1024,
  maxFileLabel: "5 MB",
  maxAssets: MAX_ASSETS,
  // plugin.js, config.json and the assets/ folder entry the packer writes, beside the assets.
  // plugin.css is one of the rest, so with a stylesheet one asset fewer fits.
  maxArchiveEntries: MAX_ASSETS + 3,
  // Compared as written: the server does not lower-case, so "icon.PNG" is dropped.
  assetExtensions: [".svg", ".png", ".jpg", ".jpeg"],
};

export const megabytes = (bytes) => (bytes / 1e6).toFixed(1);

/**
 * PluginLocale: the tag the portal passes to setLanguage, mapped to the enum member that
 * names it. A locale table keyed by a hand-written tag is a silent failure - "ja" is not
 * "ja-JP", so the plugin compiles, installs and never shows that language - which is why
 * both the scaffolder and the validator compare against this list rather than trusting a
 * string. Ordered as the SDK declares them.
 */
export const PLUGIN_LOCALES = {
  az: "AZ",
  cs: "CS",
  de: "DE",
  "en-GB": "EN_GB",
  "en-US": "EN_US",
  es: "ES",
  fr: "FR",
  it: "IT",
  lv: "LV",
  nl: "NL",
  pl: "PL",
  "pt-BR": "PT_BR",
  pt: "PT",
  ro: "RO",
  sk: "SK",
  sl: "SL",
  "sq-AL": "SQ_AL",
  fi: "FI",
  vi: "VI",
  tr: "TR",
  "el-GR": "EL_GR",
  bg: "BG",
  ru: "RU",
  "sr-Cyrl-RS": "SR_CYRL_RS",
  "sr-Latn-RS": "SR_LATN_RS",
  "uk-UA": "UK_UA",
  "hy-AM": "HY_AM",
  "ar-SA": "AR_SA",
  si: "SI",
  "lo-LA": "LO_LA",
  "zh-CN": "ZH_CN",
  "ja-JP": "JA_JP",
  "ko-KR": "KO_KR",
};

export const LOCALE_TAGS = Object.keys(PLUGIN_LOCALES);

/** The enum member naming a tag, e.g. "pt-BR" -> PT_BR. */
export const localeMember = (tag) => PLUGIN_LOCALES[tag];

/** The tags a plausible-but-wrong one was probably meant to be: "ja" -> ja-JP, "zh" -> zh-CN. */
export const localeSuggestions = (tag) => {
  const wanted = String(tag).toLowerCase().replace(/_/g, "-");
  const language = wanted.split("-")[0];

  return LOCALE_TAGS.filter((known) => {
    const lower = known.toLowerCase();
    return lower === wanted || lower.split("-")[0] === language;
  });
};

/** UsersType values - the enum keys are camelCase, the host compares the values. */
export const USERS_TYPES = ["Owner", "DocSpaceAdmin", "RoomAdmin", "Collaborator", "User"];

/** The values of the newer UserRole enum, which the portal matches as well as UsersType's. */
export const USER_ROLES = ["Owner", "FullAdmin", "RoomAdmin", "PortalUser", "Guest"];

export const DEVICES = ["mobile", "tablet", "desktop"];

/** ThemeBase values: the portal theme a plugin theme is drawn over. */
export const THEME_BASES = ["light", "dark"];

/** IThemePalette: the roles the portal repaints; any other field is ignored. */
export const THEME_ROLES = [
  "background",
  "sidebar",
  "hover",
  "control",
  "divider",
  "border",
  "text",
  "textSecondary",
  "icon",
  "muted",
];

export const EVENT_TYPES = [
  "create",
  "rename",
  "create_room",
  "edit_room",
  "change_column",
  "change_user_type",
  "create_plugin_file",
];

/** Actions that are a no-op unless their payload field is present in the message. */
export const ACTION_PAYLOAD = {
  "update-props": "newProps",
  "update-context": "contextProps",
  "show-toast": "toastProps",
  "show-modal": "modalDialogProps",
  "show-create-dialog-modal": "createDialogProps",
  "update-create-dialog-modal": "createDialogProps",
  "show-selector": "selectorProps",
  "update-selector": "selectorProps",
  "show-media-viewer": "mediaViewerProps",
  "update-media-viewer": "mediaViewerProps",
  "add-floating-operations-button": "floatingOperationsButtonProps",
  "update-floating-operations-button": "floatingOperationsButtonProps",
  "remove-floating-operations-button": "floatingOperationsButtonPropsId",
  "show-notification-card": "notificationCardProps",
  "close-notification-card": "notificationCardId",
  "send-post-message": "postMessage",
  "show-html-in-frame": "htmlFrameProps",
  "save-settings": "settings",
  navigate: "navigatePath",
};

const PAYLOAD_FREE_ACTIONS = [
  "update-status",
  "close-modal",
  "close-selector",
  "close-media-viewer",
  "open-info-panel",
  "update-context-menu-items",
  "update-info-panel-items",
  "update-main-button-items",
  "update-profile-menu-items",
  "update-file-items",
  "update-event-listener-items",
  "update-article-button-items",
  "update-article-navigation-items",
  "update-dashboard-widget-items",
  "update-article-widget-item",
  "update-profile-tab-items",
  "update-profile-field-items",
  "update-info-panel-widget-items",
  "update-settings-tab-items",
  "update-article-badge-items",
  "update-item-badge-items",
  "update-files-selector-items",
];

export const KNOWN_ACTIONS = [...Object.keys(ACTION_PAYLOAD), ...PAYLOAD_FREE_ACTIONS];

/**
 * Compares the tables above against the SDK the project installed. A mismatch is this
 * tool's contract having aged, not the plugin's fault. Returns warning messages.
 */
export const checkSdkDrift = (sdk, installedVersion) => {
  const drift = [];

  const summarise = (values) =>
    values.length > 5 ? `${values.slice(0, 5).join(", ")} and ${values.length - 5} more` : values.join(", ");

  const compare = (label, ours, theirs, hint) => {
    if (!Array.isArray(theirs) || theirs.length === 0) return;

    const added = theirs.filter((v) => !ours.includes(v));
    const gone = ours.filter((v) => !theirs.includes(v));

    if (added.length)
      drift.push(`the installed SDK has ${label} this tool does not know: ${summarise(added)}${hint ?? ""}`);
    if (gone.length)
      drift.push(`this tool expects ${label} the installed SDK does not have: ${summarise(gone)}`);
  };

  const major = Number(String(installedVersion ?? "").split(".")[0]);
  if (Number.isInteger(major) && major !== SDK_MAJOR)
    drift.push(
      major < SDK_MAJOR
        ? `the project installed ${SDK_PACKAGE} ${installedVersion}, but this tool encodes the portal contract for ${SDK_MAJOR}.x - that SDK has no React entry, no "component" props and no ArticleNavigation scope, so the plugin is limited to the deprecated declarative trees (see references/plugins/scopes.md)`
        : `the project installed ${SDK_PACKAGE} ${installedVersion}, but this tool encodes the portal contract for ${SDK_MAJOR}.x - a scope or action the SDK adds ahead of the portal compiles and then does nothing (see references/plugins/scopes.md)`,
    );

  const values = (enumObject) => (enumObject ? Object.values(enumObject) : []);

  compare("PluginLocale values", LOCALE_TAGS, values(sdk.PluginLocale));
  compare("UsersType values", USERS_TYPES, values(sdk.UsersType));
  compare("UserRole values", USER_ROLES, values(sdk.UserRole));
  compare("Devices values", DEVICES, values(sdk.Devices));
  compare("Events values", EVENT_TYPES, values(sdk.Events));
  compare("Section values", SECTIONS, values(sdk.Section));
  compare("ThemeBase values", THEME_BASES, values(sdk.ThemeBase));
  compare("SettingsSection values", SETTINGS_SECTIONS, values(sdk.SettingsSection));
  compare("ContactType values", CONTACT_TYPES, values(sdk.ContactType));
  compare(
    "actions",
    KNOWN_ACTIONS,
    values(sdk.Actions),
    " - a returned message using one of those is not checked for its payload",
  );

  return drift;
};
