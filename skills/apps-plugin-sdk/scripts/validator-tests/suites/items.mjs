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

  const navIconShapes = workspace.validateProject("nav-icon-shapes", {
    pkg: manifestFor("nav-icon-shapes", "FixtureNavIconShapes", { scopes: ["ArticleNavigation"] }),
    bundle: mapScopePlugin({
      field: "pages",
      adder: "addArticleNavigationItem",
      getter: "getArticleNavigationItems",
      onLoadBody: `this.pages.set("fixture-nav-icon-shapes-outlined", { key: "fixture-nav-icon-shapes-outlined", label: "Outlined", icon: "outlined.svg", component: () => null });
    this.pages.set("fixture-nav-icon-shapes-unscaled", { key: "fixture-nav-icon-shapes-unscaled", label: "Unscaled", icon: "unscaled.svg", component: () => null });
    this.pages.set("fixture-nav-icon-shapes-group", { key: "fixture-nav-icon-shapes-group", label: "Group", icon: "group.svg", component: () => null });
    this.pages.set("fixture-nav-icon-shapes-filled", { key: "fixture-nav-icon-shapes-filled", label: "Filled", icon: "logo.svg", component: () => null });`,
    }),
    src: scopeSource({ adder: "addArticleNavigationItem", getter: "getArticleNavigationItems" }),
    assets: [
      "logo.svg",
      { name: "outlined.svg", contents: outlinedIcon },
      { name: "unscaled.svg", contents: unscaledIcon },
      { name: "group.svg", contents: groupFilledIcon },
    ],
  });

  check(
    "a sidebar icon drawn only with strokes is warned about, since the sidebar recolors the fill of its shapes",
    navIconShapes.warningsMention('icon "outlined.svg" has no shape with a fill'),
    navIconShapes.messageSummary,
  );
  check(
    "a sidebar icon without a viewBox is warned about",
    navIconShapes.warningsMention('icon "unscaled.svg" has no viewBox') &&
      !navIconShapes.mentions('icon "unscaled.svg" has no shape with a fill'),
    navIconShapes.messageSummary,
  );
  check(
    "a fill on a group, or on each shape with a viewBox, draws no icon warning",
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
    this.widgets.set("fixture-info-panel-widget-empty", { key: "fixture-info-panel-widget-empty", filesType: ["room"] });`,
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
