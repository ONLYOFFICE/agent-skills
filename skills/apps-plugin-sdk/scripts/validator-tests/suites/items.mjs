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
 * Registered items and the messages their callbacks return. One mistake runs through most
 * of it: the enum key where the host compares the value. `UsersType.owner` is "Owner",
 * `Actions.showModal` is "show-modal", and a wrong spelling is not a type error.
 */

import {
  contextMenuPlugin,
  contextMenuSource,
  filePlugin,
  groupActionPlugin,
  manifestFor,
  mapScopePlugin,
  multiScopePlugin,
  multiScopeSource,
  reactItemsPlugin,
  scopeSource,
} from "../fixtures.mjs";

export const title = "items, filters and messages";

export default ({ workspace, check }) => {
  // --- filter fields, payloads and a scope that registers nothing ---------------

  const items = workspace.validateProject(
    "filter",
    {
      pkg: manifestFor("filter", "FixtureFilter", {
        scopes: ["ContextMenu", "MainButton", "InfoPanel"],
      }),
      bundle: multiScopePlugin(),
      src: multiScopeSource(),
    },
    "--invoke",
  );

  check(
    "usersType on a ContextMenu item is an error",
    items.mentions("ContextMenu") && items.mentions("host reads usersTypes"),
  );
  check(
    "usersTypes on a MainButton item is an error",
    items.mentions("MainButton") && items.mentions("host reads usersType for"),
  );
  check(
    "show-toast without toastProps is an error",
    items.mentions('action "show-toast" without toastProps'),
  );
  check(
    "show-modal without modalDialogProps is an error",
    items.mentions('action "show-modal" without modalDialogProps'),
  );
  check(
    "a scope whose items are never registered is an error",
    items.mentions('scope "InfoPanel" is declared but addInfoPanelItem'),
  );

  // --- values the host compares exactly ----------------------------------------

  const values = workspace.validateProject("values", {
    pkg: manifestFor("values", "FixtureValues"),
    bundle: contextMenuPlugin({
      filters: `usersTypes: ["admin"], devices: ["phone"]`,
    }),
    src: contextMenuSource(),
  });

  check(
    "a usersTypes value outside the enum is an error",
    values.mentions('usersTypes contains "admin"'),
    "the enum keys are camelCase but the host matches the PascalCase values",
  );
  check("a devices value outside the enum is an error", values.mentions('contains "phone"'));

  const emptyFilter = workspace.validateProject("empty-filter", {
    pkg: manifestFor("empty-filter", "FixtureEmptyFilter"),
    bundle: contextMenuPlugin({ filters: `usersTypes: []` }),
    src: contextMenuSource(),
  });

  check(
    "an empty filter array is an error, since it matches nobody",
    emptyFilter.errorsMention("usersTypes is an empty array"),
    emptyFilter.messageSummary,
  );

  // --- bulk actions: the group form is a different item ------------------------

  const groupOnly = workspace.validateProject(
    "group-action",
    {
      pkg: manifestFor("group-action", "FixtureGroup", { scopes: ["ContextMenu"] }),
      bundle: groupActionPlugin({ isGroupAction: true }),
      src: contextMenuSource(),
    },
    "--invoke",
  );

  check(
    "a group action with only onGroupClick is accepted",
    !groupOnly.errorsMention("onItemClick"),
    groupOnly.errorSummary,
  );

  const groupUnmarked = workspace.validateProject(
    "group-unmarked",
    {
      pkg: manifestFor("group-unmarked", "FixtureUnmarked", { scopes: ["ContextMenu"] }),
      bundle: groupActionPlugin({ isGroupAction: false }),
      src: contextMenuSource(),
    },
    "--invoke",
  );

  check(
    "onGroupClick without isGroupAction is an error, since the host calls onItemClick",
    groupUnmarked.errorsMention("not marked isGroupAction"),
    groupUnmarked.errorSummary,
  );

  // --- React surfaces: component or body, never neither --------------------------

  const react = workspace.validateProject("react-items", {
    pkg: manifestFor("react", "FixtureReact", { scopes: ["InfoPanel", "ArticleNavigation"] }),
    bundle: reactItemsPlugin(),
    src: `getInfoPanelItems(); getArticleNavigationItems(); const item = { icon: "logo.svg" }; export default plugin;`,
  });

  check(
    "an item with a React component and no body passes the shape check",
    !react.hasFindingMentioning('"fixture-react-good"'),
    react.messageSummary,
  );
  check(
    "a JSX element where a component is expected is an error",
    react.errorsMention('"fixture-react-element" component is a JSX element'),
    react.messageSummary,
  );
  check(
    "the deprecated body and onLoad are warnings, and the tree is not walked",
    react.warningCodes.includes("deprecated") &&
      react.hasFindingMentioning('"fixture-react-legacy"', "body") &&
      react.hasFindingMentioning('"fixture-react-legacy"', "onLoad"),
    react.messageSummary,
  );
  check(
    "an item with neither component nor body is an error",
    react.errorsMention('"fixture-react-empty" has neither component nor body'),
  );
  check(
    "an appears value outside Section is an error",
    react.errorsMention('appears contains "Dashboard"'),
    react.messageSummary,
  );

  // --- callbacks get the argument the host would pass --------------------------
  //
  // Handing every callback a bare id made correct File plugins look like they throw,
  // which trains people to ignore the warnings.

  const file = workspace.validateProject(
    "file",
    {
      pkg: manifestFor("file", "FixtureFile", { scopes: ["File"] }),
      bundle: filePlugin(),
      src: scopeSource({ adder: "addFileItem", getter: "getFileItems" }),
    },
    "--invoke",
  );

  check(
    "a File onClick reading its file argument does not look like a throw",
    file.ok && !file.mentions("threw"),
    `findings: ${file.messageSummary}`,
  );

  // --- action strings the host will not match ----------------------------------

  const action = workspace.validateProject(
    "action",
    {
      pkg: manifestFor("action", "FixtureAction"),
      bundle: contextMenuPlugin({
        click: `return { actions: ["showToast"], toastProps: [{ type: "success", title: "done" }] };`,
      }),
      src: contextMenuSource(),
    },
    "--invoke",
  );

  check(
    "an action given as the enum key is an error",
    !action.ok && action.hasFindingMentioning('"showToast"', 'the value is "show-toast"'),
    action.messageSummary,
  );

  // --- a hook called from a class-side callback ---------------------------------
  //
  // A context menu click has no runtime context; the hooks only work inside the component
  // ONLYOFFICE Apps renders. The finding has to say that rather than "threw".

  const hookInCallback = workspace.validateProject(
    "hook-in-callback",
    {
      pkg: manifestFor("hook", "FixtureHook"),
      bundle: contextMenuPlugin({
        click: `const { showToast } = usePluginActions(); showToast({ type: "success", title: "x" });`,
      }),
      src: contextMenuSource(),
    },
    "--invoke",
  );

  check(
    "a hook called from a callback is an error that names the fix",
    hookInCallback.errorCodes.includes("message") &&
      hookInCallback.mentions("A class-side callback has no runtime context"),
    hookInCallback.messageSummary,
  );

  // --- a click whose request fails and nothing catches it -----------------------
  //
  // The sandbox refuses every request, which is exactly the portal's case whenever the
  // request fails: the rejection escapes and the click does nothing.

  const uncaught = workspace.validateProject(
    "uncaught-fetch",
    {
      pkg: manifestFor("uncaught-fetch", "FixtureUncaught"),
      bundle: contextMenuPlugin({
        click: `await fetch("https://portal.example.com/api/2.0/files/file/1", { credentials: "include" });
        return { actions: ["show-toast"], toastProps: [{ type: "success", title: "done" }] };`,
      }),
      src: contextMenuSource(),
    },
    "--invoke",
  );

  check(
    "a click that fetches with no catch is an error, not a warning",
    uncaught.errorsMention("threw after its request failed") && !uncaught.mentions("took its failure path"),
    uncaught.messageSummary,
  );

  const caughtThenThrew = workspace.validateProject(
    "caught-then-threw",
    {
      pkg: manifestFor("caught-then-threw", "FixtureCaughtThenThrew"),
      bundle: contextMenuPlugin({
        click: `try { await fetch("https://portal.example.com/api/2.0/files/file/1"); } catch {}
        return null.actions;`,
      }),
      src: contextMenuSource(),
    },
    "--invoke",
  );

  check(
    "a click that caught its request and then threw something else stays a warning",
    !caughtThenThrew.errorsMention("threw after its request failed") && caughtThenThrew.warningsMention("threw"),
    caughtThenThrew.messageSummary,
  );

  // --- submenu children carry their parent's mistakes ----------------------------

  const submenu = workspace.validateProject(
    "submenu",
    {
      pkg: manifestFor("submenu", "FixtureSubmenu"),
      bundle: mapScopePlugin({
        field: "items",
        adder: "addContextMenuItem",
        getter: "getContextMenuItems",
        onLoadBody: `
    this.items.set("fixture-submenu-parent", {
      key: "fixture-submenu-parent", label: "Parent", icon: "logo.svg",
      items: [
        { key: "fixture-submenu-a", label: "A", icon: "logo.svg", usersType: ["Owner"],
          async onItemClick() { return { actions: ["show-toast"] }; } },
        { key: "fixture-submenu-b", label: "B", icon: "logo.svg" },
        { key: "fixture-submenu-c", label: "C", icon: "logo.svg",
          async onClick() { return { actions: ["open-info-panel", "update-create-dialog-modal"], createDialogProps: {} }; } },
        { key: "fixture-submenu-d", label: "D", icon: "logo.svg",
          async onGroupClick() { return { actions: [] }; } },
      ],
    });`,
      }),
      src: contextMenuSource(),
    },
    "--invoke",
  );

  check(
    "the wrong filter field on a submenu child is an error",
    submenu.errorsMention('> "fixture-submenu-a" uses usersType'),
    submenu.messageSummary,
  );
  check(
    "a submenu child's click is invoked and its message is reported against the child",
    submenu.errorsMention('> "fixture-submenu-a" onItemClick returns action "show-toast" without toastProps'),
    submenu.messageSummary,
  );
  check(
    "a submenu child with only onGroupClick and no isGroupAction is an error",
    submenu.errorsMention('> "fixture-submenu-d" has only onGroupClick but is not marked isGroupAction'),
    submenu.messageSummary,
  );
  check(
    "a submenu child with no click is an error",
    submenu.errorsMention('> "fixture-submenu-b" has neither onItemClick nor nested items'),
    submenu.messageSummary,
  );
  check(
    "a deprecated onClick on a context menu item is a warning",
    submenu.warningCodes.includes("deprecated") && submenu.warningsMention("name it onItemClick"),
    submenu.messageSummary,
  );
  check(
    "open-info-panel without a tab is a warning",
    submenu.warningsMention('"open-info-panel" without infoPanelTab'),
    submenu.messageSummary,
  );
  check(
    "update-create-dialog-modal from a menu click is a warning",
    submenu.warningsMention('"update-create-dialog-modal", which the portal ignores from this callback'),
    submenu.messageSummary,
  );

  // --- people and groups in Contacts -------------------------------------------

  const contacts = workspace.validateProject(
    "contacts",
    {
      pkg: manifestFor("contacts", "FixtureContacts"),
      bundle: mapScopePlugin({
        onLoadBody: `
    const onItemClick = async (id) => {
      if (typeof id !== "string") throw new Error("not a person");
      return { actions: ["show-toast"] };
    };
    const add = (key, rest) => this.items.set(key, { key, label: key, icon: "logo.svg", onItemClick, ...rest });
    add("fixture-contacts-person", { fileType: [], contactTypes: ["member", "guest"] });
    const toast = async () => ({ actions: ["show-toast"] });
    add("fixture-contacts-both", { fileType: ["file"], contactTypes: ["group"], itemSecurity: ["Edit"], onItemClick: toast });
    add("fixture-contacts-bulk", { fileType: [], contactTypes: ["guest"], isGroupAction: true, onItemClick: undefined,
      onGroupClick: async ([{ id, itemType }]) => ({ actions: itemType === "guest" && typeof id === "string" ? ["show-toast"] : [] }) });
    add("fixture-contacts-parent", { fileType: [], contactTypes: ["member"], onItemClick: undefined,
      items: [{ key: "fixture-contacts-child", label: "Child", icon: "logo.svg", onItemClick }] });
    add("fixture-contacts-split", { fileType: ["file"], contactTypes: ["member", "group"], onItemClick: undefined,
      items: Object.entries({
        same: {}, files: { fileType: ["file"] }, people: { fileType: [] },
        group: { contactTypes: ["group"] }, guest: { contactTypes: ["guest"] }, role: { contactTypes: ["user"] },
      }).map(([name, lists]) => ({ key: "fixture-split-" + name, label: name, icon: "logo.svg", onItemClick: toast, ...lists })) });
    add("fixture-contacts-rights", { fileType: [], contactTypes: ["member"], itemSecurity: ["Edit"] });
    add("fixture-contacts-off", { fileType: ["file"], contactTypes: [], onItemClick: toast });
    add("fixture-contacts-open", { contactTypes: ["member"] });
    add("fixture-contacts-role", { fileType: [], contactTypes: ["user"] });
    add("fixture-contacts-empty", { fileType: [], contactTypes: [] });
    add("fixture-contacts-string", { fileType: [], contactTypes: "member" });`,
      }),
      src: contextMenuSource(),
    },
    "--invoke",
  );

  check(
    "an item for Contacts is clicked on a person, its submenu child too, and a group action gets the type",
    contacts.errorsMention('"fixture-contacts-person" onItemClick on a member returns action "show-toast"') &&
      contacts.errorsMention('> "fixture-contacts-child" onItemClick on a member returns action "show-toast"') &&
      contacts.errorsMention('"fixture-contacts-bulk" onGroupClick on a guest returns action "show-toast"') &&
      !contacts.hasFindingMentioning('"fixture-contacts-person"', "threw") &&
      !contacts.hasFindingMentioning('"fixture-contacts-child"', "threw"),
    contacts.messageSummary,
  );

  const clickedOn = (child) =>
    Object.entries({ file: "", member: " on a member", guest: " on a guest", group: " on a group" })
      .filter(([, on]) => contacts.errorsMention(`> "fixture-split-${child}" onItemClick${on} returns action "show-toast"`))
      .map(([target]) => target)
      .join("+");

  check(
    "a submenu child is clicked where the portal shows it: by its own lists or else its parent's, and only where the parent is",
    clickedOn("same") === "file+member" &&
      clickedOn("files") === "file" &&
      clickedOn("people") === "member" &&
      clickedOn("group") === "group" &&
      clickedOn("guest") === "",
    contacts.messageSummary,
  );
  check(
    "a submenu child for people its parent is not shown for is a warning",
    contacts.warningsMention('> "fixture-split-guest" contactTypes lists guest, where its parent is not shown') &&
      !contacts.hasFindingMentioning('> "fixture-split-group"', "its parent is not shown"),
    contacts.messageSummary,
  );
  check(
    "a filter of files and rooms on an item that is only for Contacts is a warning, since Contacts do not check it",
    contacts.warningsMention('"fixture-contacts-rights" sets itemSecurity, which the portal does not check in Contacts') &&
      !contacts.hasFindingMentioning('"fixture-contacts-both" sets itemSecurity'),
    contacts.messageSummary,
  );
  check(
    "an item for files and for Contacts is clicked on both",
    contacts.errorsMention('"fixture-contacts-both" onItemClick returns action "show-toast"') &&
      contacts.errorsMention('"fixture-contacts-both" onItemClick on a group returns action "show-toast"'),
    contacts.messageSummary,
  );
  check(
    "contactTypes without fileType is a warning, since a portal before 4.1 shows the item for every file",
    contacts.warningsMention('"fixture-contacts-open" has contactTypes but no fileType') &&
      !contacts.hasFindingMentioning('"fixture-contacts-person"', "no fileType"),
    contacts.messageSummary,
  );
  check(
    "contactTypes that names nobody is an error: a value outside the enum, an empty array, not an array",
    contacts.errorsMention('"fixture-contacts-role" contactTypes contains "user", which is not a ContactType value') &&
      contacts.errorsMention('"fixture-contacts-empty" contactTypes is an empty array') &&
      contacts.errorsMention('"fixture-contacts-string" contactTypes must be an array') &&
      contacts.errorsMention('> "fixture-split-role" contactTypes contains "user"') &&
      !contacts.hasFindingMentioning('"fixture-contacts-off" contactTypes'),
    contacts.messageSummary,
  );

  // --- scope-specific shapes ---------------------------------------------------

  const mainButton = workspace.validateProject("main-button-dead", {
    pkg: manifestFor("main-button-dead", "FixtureMainDead", { scopes: ["MainButton"] }),
    bundle: mapScopePlugin({
      field: "items",
      adder: "addMainButtonItem",
      getter: "getMainButtonItems",
      onLoadBody: `this.items.set("fixture-main-button-dead-new", { key: "fixture-main-button-dead-new", label: "New thing", icon: "logo.svg" });`,
    }),
    src: scopeSource({ adder: "addMainButtonItem", getter: "getMainButtonItems" }),
  });

  check(
    "a main button item with no click and no children is an error",
    mainButton.errorsMention("has neither onItemClick nor nested items"),
    mainButton.messageSummary,
  );

  const mainButtonChild = workspace.validateProject("main-button-child-filter", {
    pkg: manifestFor("main-button-child-filter", "FixtureMainChild", { scopes: ["MainButton"] }),
    bundle: mapScopePlugin({
      field: "items",
      adder: "addMainButtonItem",
      getter: "getMainButtonItems",
      onLoadBody: `this.items.set("fixture-main-child-parent", { key: "fixture-main-child-parent", label: "New", icon: "logo.svg",
      items: [{ key: "fixture-main-child-a", label: "A", icon: "logo.svg", usersType: ["owner"], devices: ["mobile"], async onItemClick() {} },
        { key: "fixture-main-child-b", label: "B", icon: "logo.svg", usersType: [], async onItemClick() {} }] });`,
    }),
    src: scopeSource({ adder: "addMainButtonItem", getter: "getMainButtonItems" }),
  });

  check(
    "a filter on a main button child is a warning, since the portal reads it on the parent only",
    mainButtonChild.warningsMention('> "fixture-main-child-a" sets usersType') &&
      mainButtonChild.warningsMention('> "fixture-main-child-a" sets devices'),
    mainButtonChild.messageSummary,
  );
  check(
    "a main button child's filter values are not judged, since nothing reads them",
    mainButtonChild.warningsMention('> "fixture-main-child-b" sets usersType') &&
      !mainButtonChild.errorsMention("fixture-main-child-b"),
    mainButtonChild.messageSummary,
  );

  const fileKey = workspace.validateProject("file-key", {
    pkg: manifestFor("file-key", "FixtureFileKey", { scopes: ["File"] }),
    bundle: mapScopePlugin({
      field: "files",
      adder: "addFileItem",
      getter: "getFileItems",
      onLoadBody: `this.files.set("md", { extension: ".md", fileTypeName: "Markdown", async onClick() {} });`,
    }),
    src: scopeSource({ adder: "addFileItem", getter: "getFileItems" }),
  });

  check(
    "a File item stored under a key other than its extension is an error",
    fileKey.errorsMention('stored under a key other than its extension ".md"'),
    fileKey.messageSummary,
  );

  const extension = workspace.validateProject("file-no-dot", {
    pkg: manifestFor("file-no-dot", "FixtureNoDot", { scopes: ["File"] }),
    bundle: mapScopePlugin({
      field: "files",
      adder: "addFileItem",
      getter: "getFileItems",
      onLoadBody: `this.files.set("thing", { extension: "thing", fileTypeName: "Thing", async onClick() {} });`,
    }),
    src: scopeSource({ adder: "addFileItem", getter: "getFileItems" }),
  });

  check(
    "a File extension without its dot is an error",
    extension.errorsMention('extension "thing" has no leading dot'),
    extension.messageSummary,
  );

  const navIcon = workspace.validateProject("nav-png", {
    pkg: manifestFor("nav-png", "FixtureNavPng", { scopes: ["ArticleNavigation"] }),
    bundle: mapScopePlugin({
      field: "pages",
      adder: "addArticleNavigationItem",
      getter: "getArticleNavigationItems",
      onLoadBody: `this.pages.set("fixture-nav-png-page", { key: "fixture-nav-png-page", label: "Page", icon: "logo.png", component: () => null });`,
    }),
    src: scopeSource({ adder: "addArticleNavigationItem", getter: "getArticleNavigationItems" }),
    assets: ["logo.svg", "logo.png"],
  });

  check(
    "an ArticleNavigation icon that is not an SVG is an error",
    navIcon.errorsMention('icon "logo.png" is not an SVG'),
    navIcon.messageSummary,
  );

  const outlinedIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">
  <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="#657077" stroke-width="1.6"/>
  <path d="M12.6 12.6L17 17" fill="none" stroke="#657077" stroke-width="1.8"/>
</svg>`;
  const unscaledIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><path d="M0 0h16v16H0z" fill="#657077"/></svg>`;
  const groupFilledIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><g fill="#657077"><path d="M0 0h16v16H0z"/></g></svg>`;
  const rectIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="2" fill="#657077"/></svg>`;

  const navIconShapes = workspace.validateProject("nav-icon-shapes", {
    pkg: manifestFor("nav-icon-shapes", "FixtureNavIconShapes", { scopes: ["ArticleNavigation"] }),
    bundle: mapScopePlugin({
      field: "pages",
      adder: "addArticleNavigationItem",
      getter: "getArticleNavigationItems",
      onLoadBody: `this.pages.set("fixture-nav-icon-shapes-outlined", { key: "fixture-nav-icon-shapes-outlined", label: "Outlined", icon: "outlined.svg", component: () => null });
    this.pages.set("fixture-nav-icon-shapes-unscaled", { key: "fixture-nav-icon-shapes-unscaled", label: "Unscaled", icon: "unscaled.svg", component: () => null });
    this.pages.set("fixture-nav-icon-shapes-group", { key: "fixture-nav-icon-shapes-group", label: "Group", icon: "group.svg", component: () => null });
    this.pages.set("fixture-nav-icon-shapes-rect", { key: "fixture-nav-icon-shapes-rect", label: "Rect", icon: "rect.svg", component: () => null });
    this.pages.set("fixture-nav-icon-shapes-filled", { key: "fixture-nav-icon-shapes-filled", label: "Filled", icon: "logo.svg", component: () => null });`,
    }),
    src: scopeSource({ adder: "addArticleNavigationItem", getter: "getArticleNavigationItems" }),
    assets: [
      "logo.svg",
      { name: "outlined.svg", contents: outlinedIcon },
      { name: "unscaled.svg", contents: unscaledIcon },
      { name: "group.svg", contents: groupFilledIcon },
      { name: "rect.svg", contents: rectIcon },
    ],
  });

  check(
    "a sidebar icon drawn with strokes is warned about, since the sidebar fills every path and circle",
    navIconShapes.warningsMention('icon "outlined.svg" is drawn with a stroke'),
    navIconShapes.messageSummary,
  );
  check(
    "a sidebar icon drawn with a rect is warned about, since the sidebar recolors only paths and circles",
    navIconShapes.warningsMention('icon "rect.svg" draws a <rect>'),
    navIconShapes.messageSummary,
  );
  check(
    "a sidebar icon without a viewBox is warned about, and for nothing else when its paths are filled",
    navIconShapes.warningsMention('icon "unscaled.svg" has no viewBox') &&
      !navIconShapes.mentions('icon "unscaled.svg" is drawn') &&
      !navIconShapes.mentions('icon "unscaled.svg" draws'),
    navIconShapes.messageSummary,
  );
  check(
    "filled paths with a viewBox, the fill on them or on a group, draw no icon warning",
    !navIconShapes.mentions('icon "group.svg"') && !navIconShapes.mentions('icon "logo.svg"'),
    navIconShapes.messageSummary,
  );

  const navNowhere = workspace.validateProject("nav-appears-empty", {
    pkg: manifestFor("nav-appears-empty", "FixtureNavNowhere", { scopes: ["ArticleNavigation"] }),
    bundle: mapScopePlugin({
      field: "pages",
      adder: "addArticleNavigationItem",
      getter: "getArticleNavigationItems",
      onLoadBody: `this.pages.set("fixture-nav-appears-empty-page", { key: "fixture-nav-appears-empty-page", label: "Page", icon: "logo.svg", component: () => null, appears: [] });`,
    }),
    src: scopeSource({ adder: "addArticleNavigationItem", getter: "getArticleNavigationItems" }),
  });

  check(
    "an empty appears is an error, since the entry is shown in no section",
    navNowhere.errorsMention("appears is an empty array"),
    navNowhere.messageSummary,
  );

  const navKey = workspace.validateProject("nav-key", {
    pkg: manifestFor("nav-key", "FixtureNavKey", { scopes: ["ArticleNavigation"] }),
    bundle: mapScopePlugin({
      field: "pages",
      adder: "addArticleNavigationItem",
      getter: "getArticleNavigationItems",
      onLoadBody: `this.pages.set("fixture-nav-key-good", { key: "fixture-nav-key-good", label: "Good", icon: "logo.svg", component: () => null });
    this.pages.set("fixture-nav-key?tab", { key: "fixture-nav-key?tab", label: "Query", icon: "logo.svg", component: () => null });`,
    }),
    src: scopeSource({ adder: "addArticleNavigationItem", getter: "getArticleNavigationItems" }),
  });

  check(
    "an ArticleNavigation key that is not letters, digits and hyphens is a warning, and a plain one passes",
    navKey.warningsMention('ArticleNavigation item "fixture-nav-key?tab" key is not letters, digits and hyphens') &&
      !navKey.hasFindingMentioning('"fixture-nav-key-good"'),
    navKey.messageSummary,
  );

  // --- the Home page: a card for a page, a widget of its own --------------------

  const navCard = workspace.validateProject(
    "nav-dashboard-card",
    {
      pkg: manifestFor("nav-dashboard-card", "FixtureNavCard", { scopes: ["ArticleNavigation"] }),
      bundle: mapScopePlugin({
        field: "pages",
        adder: "addArticleNavigationItem",
        getter: "getArticleNavigationItems",
        onLoadBody: `this.pages.set("fixture-nav-dashboard-card-page", { key: "fixture-nav-dashboard-card-page", label: "Page", icon: "logo.svg", component: () => null,
      dashboardCard: { async onClick() { return { actions: ["show-toast"] }; } } });`,
      }),
      src: scopeSource({ adder: "addArticleNavigationItem", getter: "getArticleNavigationItems" }),
    },
    "--invoke",
  );

  check(
    "a Home page card's onClick is invoked and its message checked like any click",
    navCard.errorsMention('"fixture-nav-dashboard-card-page" dashboardCard.onClick returns action "show-toast" without toastProps'),
    navCard.messageSummary,
  );

  // --- Developer Tools: an opt-in section, and a card on its overview -----------

  const devToolsCard = workspace.validateProject(
    "nav-devtools-card",
    {
      pkg: manifestFor("nav-devtools-card", "FixtureNavDevToolsCard", { scopes: ["ArticleNavigation"] }),
      bundle: mapScopePlugin({
        field: "pages",
        adder: "addArticleNavigationItem",
        getter: "getArticleNavigationItems",
        onLoadBody: `this.pages.set("fixture-nav-devtools-card-page", { key: "fixture-nav-devtools-card-page", label: "Page", icon: "logo.svg", component: () => null, appears: ["DeveloperTools"],
      developerToolsCard: { async onClick() { return { actions: ["show-toast"] }; } } });
    this.pages.set("fixture-nav-devtools-card-files", { key: "fixture-nav-devtools-card-files", label: "Files", icon: "logo.svg", component: () => null, appears: ["Files"], developerToolsCard: {} });
    this.pages.set("fixture-nav-devtools-card-default", { key: "fixture-nav-devtools-card-default", label: "Default", icon: "logo.svg", component: () => null, developerToolsCard: {} });`,
      }),
      src: scopeSource({ adder: "addArticleNavigationItem", getter: "getArticleNavigationItems" }),
    },
    "--invoke",
  );

  check(
    "DeveloperTools is a Section value, and a Developer Tools card's onClick is invoked and checked like any click",
    !devToolsCard.errorsMention('appears contains "DeveloperTools"') &&
      devToolsCard.errorsMention('"fixture-nav-devtools-card-page" developerToolsCard.onClick returns action "show-toast" without toastProps'),
    devToolsCard.messageSummary,
  );

  check(
    "a developerToolsCard on an item whose appears leaves out DeveloperTools, or is left out, is an error, since the portal draws no card",
    devToolsCard.errorsMention('"fixture-nav-devtools-card-files" has a developerToolsCard but appears does not list DeveloperTools') &&
      devToolsCard.errorsMention('"fixture-nav-devtools-card-default" has a developerToolsCard but appears does not list DeveloperTools') &&
      !devToolsCard.hasFindingMentioning('"fixture-nav-devtools-card-page" has a developerToolsCard'),
    devToolsCard.messageSummary,
  );

  // --- sub-items: each a page of its own, one level under its parent ------------

  const subGood = workspace.validateProject(
    "nav-sub-good",
    {
      pkg: manifestFor("nav-sub-good", "FixtureNavSubGood", { scopes: ["ArticleNavigation"] }),
      bundle: mapScopePlugin({
        field: "pages",
        adder: "addArticleNavigationItem",
        getter: "getArticleNavigationItems",
        onLoadBody: `this.pages.set("fixture-nav-sub-good-page", { key: "fixture-nav-sub-good-page", label: "Page", icon: "logo.svg", component: () => null, appears: ["Files", "DeveloperTools"],
      items: [
        { key: "fixture-nav-sub-good-list", label: "List", icon: "logo.svg", component: () => null, appears: ["Files"],
          dashboardCard: { async onClick() { return { actions: ["show-toast"], toastProps: [{ type: "success", title: "ok" }] }; } } },
        { key: "fixture-nav-sub-good-tools", label: "Tools", icon: "logo.svg", component: () => null, usersTypes: ["Owner"], developerToolsCard: {} },
      ] });`,
      }),
      src: scopeSource({ adder: "addArticleNavigationItem", getter: "getArticleNavigationItems" }),
    },
    "--invoke",
  );

  check(
    "sub-items with their own page, filters and cards pass - one without appears takes its parent's for its developerToolsCard",
    subGood.ok && !subGood.hasFindingMentioning("fixture-nav-sub-good-"),
    subGood.messageSummary,
  );

  const sub = workspace.validateProject(
    "nav-sub",
    {
      pkg: manifestFor("nav-sub", "FixtureNavSub", { scopes: ["ArticleNavigation"] }),
      bundle: mapScopePlugin({
        field: "pages",
        adder: "addArticleNavigationItem",
        getter: "getArticleNavigationItems",
        onLoadBody: `this.pages.set("fixture-nav-sub-parent", { key: "fixture-nav-sub-parent", label: "Parent", icon: "logo.svg", component: () => null, appears: ["DeveloperTools"],
      items: [
        { key: "fixture-nav-sub-inherits", label: "Inherits", icon: "logo.svg", component: () => null,
          developerToolsCard: { async onClick() { return { actions: ["show-toast"] }; } } },
        { key: "fixture-nav-sub-png", label: "Png", icon: "logo.png", component: () => null },
        { key: "fixture-nav-sub-incomplete", icon: "logo.svg" },
        { key: "fixture-nav-sub-element", label: "Element", icon: "logo.svg", component: { type: "p", props: {} } },
        { key: "fixture-nav-sub-filter", label: "Filter", icon: "logo.svg", component: () => null, usersType: ["Owner"], devices: ["phone"] },
        { key: "fixture-nav-sub-appears", label: "Appears", icon: "logo.svg", component: () => null, appears: ["Dashboard"] },
        { key: "fixture-nav-sub-key?tab", label: "Query", icon: "logo.svg", component: () => null },
        { key: "unprefixed", label: "Unprefixed", icon: "logo.svg", component: () => null },
        { key: "fixture-nav-sub-nested", label: "Nested", icon: "logo.svg", component: () => null,
          items: [{ key: "fixture-nav-sub-grandchild", label: "Grandchild", icon: "logo.png", component: () => null,
            dashboardCard: { async onClick() { return { actions: ["show-toast"] }; } } }] },
        { key: "fixture-nav-sub-parent", label: "Own parent", icon: "logo.svg", component: () => null },
        { key: "fixture-nav-sub-other", label: "Other", icon: "logo.svg", component: () => null },
      ] });
    this.pages.set("fixture-nav-sub-other", { key: "fixture-nav-sub-other", label: "Other", icon: "logo.svg", component: () => null,
      items: [
        { key: "fixture-nav-sub-card", label: "Card", icon: "logo.svg", component: () => null, developerToolsCard: {} },
        { key: "fixture-nav-sub-devtools-only", label: "Tools", icon: "logo.svg", component: () => null, appears: ["DeveloperTools"] },
      ] });
    this.pages.set("fixture-nav-sub-broken", { key: "fixture-nav-sub-broken", label: "Broken", icon: "logo.svg", component: () => null,
      items: { key: "fixture-nav-sub-object", label: "Object", icon: "logo.svg", component: () => null } });
    this.pages.set("fixture-nav-sub-holes", { key: "fixture-nav-sub-holes", label: "Holes", icon: "logo.svg", component: () => null,
      items: [null, false, { key: "fixture-nav-sub-kept", label: "Kept", icon: "logo.svg", component: () => null }] });`,
      }),
      src: scopeSource({ adder: "addArticleNavigationItem", getter: "getArticleNavigationItems" }),
      assets: ["logo.svg", "logo.png"],
    },
    "--invoke",
  );

  check(
    "a sub-item is checked as a top-level item: required fields, component, SVG icon, filters, appears, key",
    sub.errorsMention('"fixture-nav-sub-parent" > "fixture-nav-sub-png" icon "logo.png" is not an SVG') &&
      sub.errorsMention('> "fixture-nav-sub-incomplete" has no label') &&
      sub.errorsMention('> "fixture-nav-sub-incomplete" has no component') &&
      sub.errorsMention('> "fixture-nav-sub-element" component is a JSX element') &&
      sub.errorsMention('> "fixture-nav-sub-filter" uses usersType but the host reads usersTypes') &&
      sub.errorsMention('> "fixture-nav-sub-filter" devices contains "phone"') &&
      sub.errorsMention('> "fixture-nav-sub-appears" appears contains "Dashboard"') &&
      sub.warningsMention('> "fixture-nav-sub-key?tab" key is not letters, digits and hyphens') &&
      sub.warningsMention('> "unprefixed" key is not namespaced'),
    sub.messageSummary,
  );
  check(
    "a sub-item's own items are warned about, not checked and their cards not invoked, since the portal ignores them",
    sub.warningsMention('> "fixture-nav-sub-nested" has items of its own, which the portal ignores') &&
      !sub.mentions('"fixture-nav-sub-grandchild"'),
    sub.messageSummary,
  );
  check(
    "a sub-item key that repeats its parent's or another item's key is an error",
    sub.errorsMention('> "fixture-nav-sub-parent" repeats the key "fixture-nav-sub-parent"') &&
      sub.errorsMention('repeats the key "fixture-nav-sub-other"'),
    sub.messageSummary,
  );
  check(
    "a sub-item's developerToolsCard is checked against its parent's appears when it has none",
    sub.errorsMention('> "fixture-nav-sub-card" has a developerToolsCard but appears does not list DeveloperTools (a sub-item without appears takes its parent\'s)') &&
      !sub.hasFindingMentioning('"fixture-nav-sub-inherits" has a developerToolsCard'),
    sub.messageSummary,
  );
  check(
    "a sub-item listing a section its parent is not in is warned about, since it is drawn only under its parent",
    sub.warningsMention('> "fixture-nav-sub-devtools-only" appears lists DeveloperTools, where its parent is not shown'),
    sub.messageSummary,
  );
  check(
    "a sub-item's card onClick is invoked and its message checked like any click",
    sub.errorsMention('> "fixture-nav-sub-inherits" developerToolsCard.onClick returns action "show-toast" without toastProps'),
    sub.messageSummary,
  );
  check(
    "items that is not an array is an error",
    sub.errorsMention('"fixture-nav-sub-broken" items is not an array'),
    sub.messageSummary,
  );
  check(
    "an entry of items that is not an object is warned about, since the portal skips it, and the rest are checked",
    sub.warningsMention('"fixture-nav-sub-holes" items[0] is null, not a sub-item') &&
      sub.warningsMention('"fixture-nav-sub-holes" items[1] is false, not a sub-item') &&
      !sub.hasFindingMentioning('"fixture-nav-sub-kept"'),
    sub.messageSummary,
  );

  const widgets = workspace.validateProject("dashboard-widget", {
    pkg: manifestFor("dashboard-widget", "FixtureWidget", { scopes: ["DashboardWidget"] }),
    bundle: mapScopePlugin({
      field: "widgets",
      adder: "addDashboardWidgetItem",
      getter: "getDashboardWidgetItems",
      onLoadBody: `this.widgets.set("fixture-dashboard-widget-good", { key: "fixture-dashboard-widget-good", title: "Good", component: () => null });
    this.widgets.set("fixture-dashboard-widget-empty", { key: "fixture-dashboard-widget-empty", title: "Empty" });
    this.widgets.set("fixture-dashboard-widget-singular", { key: "fixture-dashboard-widget-singular", component: () => null, usersType: ["Owner"] });`,
    }),
    src: scopeSource({ adder: "addDashboardWidgetItem", getter: "getDashboardWidgetItems" }),
  });

  check(
    "DashboardWidget is a known scope and a widget with a component passes",
    !widgets.errorCodes.includes("pkg.scopes") && !widgets.hasFindingMentioning('"fixture-dashboard-widget-good"'),
    widgets.messageSummary,
  );
  check(
    "a widget without a component is an error",
    widgets.errorsMention('DashboardWidget item "fixture-dashboard-widget-empty" has no component'),
    widgets.messageSummary,
  );
  check(
    "usersType on a widget is an error, since the host reads usersTypes",
    widgets.errorsMention('"fixture-dashboard-widget-singular" uses usersType but the host reads usersTypes'),
    widgets.messageSummary,
  );

  const profileTabs = workspace.validateProject("profile-tab", {
    pkg: manifestFor("profile-tab", "FixtureProfileTab", { scopes: ["ProfileTab"] }),
    bundle: mapScopePlugin({
      field: "tabs",
      adder: "addProfileTabItem",
      getter: "getProfileTabItems",
      onLoadBody: `this.tabs.set("fixture-profile-tab-good", { key: "fixture-profile-tab-good", label: "Good", component: () => null });
    this.tabs.set("fixture-profile-tab-nameless", { key: "fixture-profile-tab-nameless", component: () => null });
    this.tabs.set("fixture-profile-tab/sync", { key: "fixture-profile-tab/sync", label: "Sync", component: () => null });`,
    }),
    src: scopeSource({ adder: "addProfileTabItem", getter: "getProfileTabItems" }),
  });

  check(
    "ProfileTab is a known scope and a tab with a label and a component passes",
    !profileTabs.errorCodes.includes("pkg.scopes") && !profileTabs.hasFindingMentioning('"fixture-profile-tab-good"'),
    profileTabs.messageSummary,
  );
  check(
    "a profile tab without a label is an error",
    profileTabs.errorsMention('ProfileTab item "fixture-profile-tab-nameless" has no label'),
    profileTabs.messageSummary,
  );
  check(
    "a profile tab key that is not letters, digits and hyphens is a warning",
    profileTabs.warningsMention('ProfileTab item "fixture-profile-tab/sync" key is not letters, digits and hyphens'),
    profileTabs.messageSummary,
  );

  const profileFields = workspace.validateProject("profile-field", {
    pkg: manifestFor("profile-field", "FixtureProfileField", { scopes: ["ProfileField"] }),
    bundle: mapScopePlugin({
      field: "fields",
      adder: "addProfileFieldItem",
      getter: "getProfileFieldItems",
      onLoadBody: `this.fields.set("fixture-profile-field-unlabelled", { key: "fixture-profile-field-unlabelled", component: () => null });
    this.fields.set("fixture-profile-field-empty", { key: "fixture-profile-field-empty", label: "Empty" });`,
    }),
    src: scopeSource({ adder: "addProfileFieldItem", getter: "getProfileFieldItems" }),
  });

  check(
    "ProfileField is a known scope and a row without a label passes",
    !profileFields.errorCodes.includes("pkg.scopes") && !profileFields.hasFindingMentioning('"fixture-profile-field-unlabelled"'),
    profileFields.messageSummary,
  );
  check(
    "a profile card row without a component is an error",
    profileFields.errorsMention('ProfileField item "fixture-profile-field-empty" has no component'),
    profileFields.messageSummary,
  );

  const infoPanelWidgets = workspace.validateProject("info-panel-widget", {
    pkg: manifestFor("info-panel-widget", "FixtureInfoPanelWidget", { scopes: ["InfoPanelWidget"] }),
    bundle: mapScopePlugin({
      field: "widgets",
      adder: "addInfoPanelWidgetItem",
      getter: "getInfoPanelWidgetItems",
      onLoadBody: `this.widgets.set("fixture-info-panel-widget-good", { key: "fixture-info-panel-widget-good", component: () => null });
    this.widgets.set("fixture-info-panel-widget-empty", { key: "fixture-info-panel-widget-empty", filesType: ["room"] });
    this.widgets.set("fixture-info-panel-widget-contacts", { key: "fixture-info-panel-widget-contacts", component: () => null, contactTypes: ["member", "user"], tabs: ["info_details"] });`,
    }),
    src: scopeSource({ adder: "addInfoPanelWidgetItem", getter: "getInfoPanelWidgetItems" }),
  });

  check(
    "InfoPanelWidget is a known scope and a widget with a component passes",
    !infoPanelWidgets.errorCodes.includes("pkg.scopes") &&
      !infoPanelWidgets.hasFindingMentioning('"fixture-info-panel-widget-good"'),
    infoPanelWidgets.messageSummary,
  );
  check(
    "an info panel widget without a component is an error",
    infoPanelWidgets.errorsMention('InfoPanelWidget item "fixture-info-panel-widget-empty" has no component'),
    infoPanelWidgets.messageSummary,
  );
  check(
    "contactTypes of an info panel widget are checked as those of a menu item, and its tabs are not read in Contacts",
    infoPanelWidgets.errorsMention('"fixture-info-panel-widget-contacts" contactTypes contains "user"') &&
      infoPanelWidgets.warningsMention('"fixture-info-panel-widget-contacts" sets tabs, which the portal does not check in Contacts'),
    infoPanelWidgets.messageSummary,
  );

  const widgetTabs = workspace.validateProject("info-panel-widget-tabs", {
    pkg: manifestFor("info-panel-widget-tabs", "FixtureWidgetTabs", { scopes: ["InfoPanelWidget"] }),
    bundle: mapScopePlugin({
      field: "widgets",
      adder: "addInfoPanelWidgetItem",
      getter: "getInfoPanelWidgetItems",
      onLoadBody: `this.widgets.set("fixture-info-panel-widget-tabs-good", { key: "fixture-info-panel-widget-tabs-good", component: () => null, tabs: ["info_members", "info_history", "info_details", "info_share", "info_metadata"] });
    this.widgets.set("fixture-info-panel-widget-tabs-string", { key: "fixture-info-panel-widget-tabs-string", component: () => null, tabs: "info_members" });
    this.widgets.set("fixture-info-panel-widget-tabs-empty", { key: "fixture-info-panel-widget-tabs-empty", component: () => null, tabs: [] });
    this.widgets.set("fixture-info-panel-widget-tabs-keyed", { key: "fixture-info-panel-widget-tabs-keyed", component: () => null, tabs: ["info_details", "fixture-info-panel-widget-tabs-tab"] });`,
    }),
    src: scopeSource({ adder: "addInfoPanelWidgetItem", getter: "getInfoPanelWidgetItems" }),
  });

  check(
    "widget tabs naming the five portal tabs pass",
    !widgetTabs.hasFindingMentioning('"fixture-info-panel-widget-tabs-good"'),
    widgetTabs.messageSummary,
  );
  check(
    "widget tabs that are not an array are an error, since the portal ignores them",
    widgetTabs.errorsMention('"fixture-info-panel-widget-tabs-string" tabs is not an array'),
    widgetTabs.messageSummary,
  );
  check(
    "empty widget tabs are an error, since the widget is shown on no tab",
    widgetTabs.errorsMention('"fixture-info-panel-widget-tabs-empty" tabs is an empty array'),
    widgetTabs.messageSummary,
  );
  check(
    "a widget tab naming a plugin tab is an error, since plugin tabs show no widgets",
    widgetTabs.errorsMention('"fixture-info-panel-widget-tabs-keyed" tabs contains "fixture-info-panel-widget-tabs-tab", which is not a portal tab') &&
      !widgetTabs.mentions('tabs contains "info_details"'),
    widgetTabs.messageSummary,
  );

  const themes = workspace.validateProject("theme", {
    pkg: manifestFor("theme", "FixtureTheme", { scopes: ["Theme"] }),
    bundle: mapScopePlugin({
      field: "themes",
      adder: "addThemeItem",
      getter: "getThemeItems",
      onLoadBody: `this.themes.set("paper", { key: "paper", label: "Paper", base: "light", palette: { background: "#f4ecd8", text: "#433422" } });
    this.themes.set("optional-role", { key: "optional-role", label: "Optional", base: "dark", palette: { background: undefined, text: "#eceff4" } });
    this.themes.set("all-undefined", { key: "all-undefined", label: "All undefined", base: "dark", palette: { background: undefined } });
    this.themes.set("no-base", { key: "no-base", label: "No base", base: "sepia", palette: { background: "#f4ecd8" } });
    this.themes.set("no-palette", { key: "no-palette", label: "No palette", base: "dark" });
    this.themes.set("odd-roles", { key: "odd-roles", label: "Odd roles", base: "dark", palette: { accent: "#ff0000", text: 12 } });
    this.themes.set("filtered", { key: "filtered", label: "Filtered", base: "dark", palette: { text: "#eceff4" }, usersTypes: ["Owner"] });
    this.themes.set("blank-label", { key: "blank-label", label: "   ", base: "light", palette: { text: "#433422" } });
    this.themes.set("empty-key", { key: "", label: "Empty key", base: "light", palette: { text: "#433422" } });
    this.themes.set("mismatch", { key: "other", label: "Mismatch", base: "light", palette: { text: "#433422" } });
    const longKey = "a".repeat(250);
    this.themes.set(longKey, { key: longKey, label: "Too long", base: "light", palette: { text: "#433422" } });`,
    }),
    src: scopeSource({ adder: "addThemeItem", getter: "getThemeItems" }),
  });

  check(
    "Theme is a known scope and a theme with a label, a base and a palette passes, its key unprefixed",
    !themes.errorCodes.includes("pkg.scopes") && !themes.hasFindingMentioning('Theme item "paper"'),
    themes.messageSummary,
  );
  check(
    "an undefined optional palette role is ignored rather than flagged as an error",
    !themes.hasFindingMentioning('Theme item "optional-role"') &&
      themes.warningsMention('Theme item "all-undefined" palette sets no role the portal repaints'),
    themes.messageSummary,
  );
  check(
    "a base that is not a ThemeBase value is an error",
    themes.errorsMention('Theme item "no-base" base "sepia" is not a ThemeBase value'),
    themes.messageSummary,
  );
  check(
    "a theme without a palette is an error",
    themes.errorsMention('Theme item "no-palette" has no palette'),
    themes.messageSummary,
  );
  check(
    "a palette field that is no role is a warning, a role that is not a string an error",
    themes.warningsMention('Theme item "odd-roles" palette has "accent", which is not a role the portal repaints') &&
      themes.errorsMention('Theme item "odd-roles" palette text is not a CSS color string'),
    themes.messageSummary,
  );
  check(
    "a filter on a theme is a warning, since the portal reads none",
    themes.warningsMention('Theme item "filtered" sets usersTypes, which the portal does not read on Theme'),
    themes.messageSummary,
  );
  check(
    "a blank label, empty key, mismatched map key, or variant over 255 chars is an error",
    themes.errorsMention('Theme item "blank-label" label is empty or not a string') &&
      themes.errorsMention('Theme item "empty-key" key is empty or not a string') &&
      themes.errorsMention('Theme item "mismatch" is stored under a key other than its key "other"') &&
      themes.errorsMention("exceeds 255 characters"),
    themes.messageSummary,
  );

  const settingsTabs = workspace.validateProject("settings-tab", {
    pkg: manifestFor("settings-tab", "FixtureSettingsTab", { scopes: ["SettingsTab"] }),
    bundle: mapScopePlugin({
      field: "tabs",
      adder: "addSettingsTabItem",
      getter: "getSettingsTabItems",
      onLoadBody: `this.tabs.set("fixture-settings-tab-good", { key: "fixture-settings-tab-good", label: "Good", section: "Security", component: () => null });
    this.tabs.set("fixture-settings-tab-nowhere", { key: "fixture-settings-tab-nowhere", label: "Nowhere", component: () => null });
    this.tabs.set("fixture-settings-tab-billing", { key: "fixture-settings-tab-billing", label: "Billing", section: "Billing", component: () => null });
    this.tabs.set("fixture-settings-tab/sync", { key: "fixture-settings-tab/sync", label: "Sync", section: "Integration", component: () => null });`,
    }),
    src: scopeSource({ adder: "addSettingsTabItem", getter: "getSettingsTabItems" }),
  });

  check(
    "SettingsTab is a known scope and a tab with a label, a section and a component passes",
    !settingsTabs.errorCodes.includes("pkg.scopes") && !settingsTabs.hasFindingMentioning('"fixture-settings-tab-good"'),
    settingsTabs.messageSummary,
  );
  check(
    "a settings tab without a section is an error",
    settingsTabs.errorsMention('SettingsTab item "fixture-settings-tab-nowhere" has no section'),
    settingsTabs.messageSummary,
  );
  check(
    "a section that is not a SettingsSection value is an error",
    settingsTabs.errorsMention('SettingsTab item "fixture-settings-tab-billing" section "Billing" is not a SettingsSection value'),
    settingsTabs.messageSummary,
  );
  check(
    "a settings tab key that is not letters, digits and hyphens is a warning",
    settingsTabs.warningsMention('SettingsTab item "fixture-settings-tab/sync" key is not letters, digits and hyphens'),
    settingsTabs.messageSummary,
  );

  const roles = workspace.validateProject("user-role", {
    pkg: manifestFor("user-role", "FixtureUserRole"),
    bundle: contextMenuPlugin({ filters: `usersTypes: ["FullAdmin", "PortalUser"]` }),
    src: contextMenuSource(),
  });

  check(
    "UserRole values are accepted as the portal accepts them",
    !roles.errorsMention("is not a valid value"),
    roles.messageSummary,
  );
};
