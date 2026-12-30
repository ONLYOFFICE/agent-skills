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
 * What the bundle actually does: import it the way the portal would, await onLoadCallback,
 * read the maps the loader would read, and with --invoke call the class-side callbacks.
 * Shapes live in shapes.mjs.
 */

import * as fs from "node:fs";

import { contactsOf, menuTargets } from "../contacts.mjs";
import { MODULE_RUNTIME, SCOPE_CONTRACT } from "../contract.mjs";
import { Check } from "./findings.mjs";
import {
  CALLBACK_TIMEOUT_MS,
  NETWORK_REFUSED,
  importModuleBundle,
  isMissingHostApi,
  network,
  resolveHostModules,
  withTimeout,
} from "./sandbox.mjs";
import { ShapeChecks } from "./shapes.mjs";

/** Members of IPlugin the loader uses on every plugin, whatever it declares. */
const REQUIRED_PLUGIN_MEMBERS = ["status", "getStatus", "updateStatus", "onLoadCallback", "setOnLoadCallback"];

/** A file as the host passes it to IFileItem.onClick. */
const FILE_STUB = {
  id: 1,
  title: "example.txt",
  fileExst: ".txt",
  folderId: 2,
  rootFolderId: 2,
  rootFolderType: 0,
  viewUrl: "https://localhost/view/1",
  webUrl: "https://localhost/doceditor/1",
  security: {},
  fileSecurity: {},
};

const isFn = (value) => typeof value === "function";

/** The FilterType values under which a files selector picks no files. */
const FILTER_NONE = 0;
const FILTER_FOLDERS_ONLY = 2;

/** What a click that opens a surface says in the source - only those plugins hide one behind a fetch. */
const OPENS_A_SURFACE = /dialogBodyComponent|mediaViewerProps/;

/**
 * Which callbacks a scope's item exposes and what the host calls each with. A React
 * `component` has nothing to invoke. ContextMenu and MainButton: onItemClick supersedes
 * onClick, and a group action is a separate entry point called with the selection.
 */
const INVOCATIONS = {
  File: (item) => (isFn(item.onClick) ? [["onClick", () => item.onClick(FILE_STUB)]] : []),
  ProfileMenu: (item) => (isFn(item.onClick) ? [["onClick", () => item.onClick()]] : []),
  EventListener: (item) => (isFn(item.eventHandler) ? [["eventHandler", () => item.eventHandler()]] : []),
  InfoPanel: (item) => (isFn(item.subMenu?.onClick) ? [["subMenu.onClick", () => item.subMenu.onClick(1)]] : []),
  ArticleButton: () => [],
  // The buttons of the Home page and Developer Tools cards; without an onClick a card only navigates to the page.
  ArticleNavigation: (item) =>
    ["dashboardCard", "developerToolsCard"]
      .filter((card) => isFn(item[card]?.onClick))
      .map((card) => [`${card}.onClick`, () => item[card].onClick()]),
  DashboardWidget: () => [],
  ProfileTab: () => [],
  ProfileField: () => [],
  InfoPanelWidget: () => [],
  Theme: () => [],
  SettingsTab: () => [],
  // Its callbacks are those of the notification panel: see #invokeNotifications.
  ArticleBadge: () => [],
  // The portal catches what a badge throws, unlike the clicks above: see #invokeRoomBadges.
  ItemBadge: () => [],
  // The portal shows what its callbacks throw: see #invokeFilesSection.
  FilesSelector: () => [],
};

/** The scopes whose items open a notification panel, and the action that redraws their number. */
const NOTIFICATION_REDRAW = {
  ArticleNavigation: { action: "update-article-navigation-items", number: "badge" },
  ArticleBadge: { action: "update-article-badge-items", number: "count" },
};

/** Every clickable part of the messages a panel loaded, as [name, run] pairs. */
const messageClicks = (notifications) =>
  notifications.flatMap((notification) => {
    const at = `message "${notification?.id ?? "?"}"`;
    const attachments = Array.isArray(notification?.attachments) ? notification.attachments : [];
    const calls = isFn(notification?.onClick) ? [[`${at} onClick`, () => notification.onClick()]] : [];

    for (const attachment of attachments)
      for (const name of ["onClick", "onLocationClick"])
        if (isFn(attachment?.[name]))
          calls.push([`${at} attachment "${attachment.title ?? "?"}" ${name}`, () => attachment[name]()]);

    return calls;
  });

const menuClicks = (item, parent) =>
  menuTargets(item, parent).flatMap((target) => {
    const at = target.itemType === "file" ? "" : ` on a ${target.itemType}`;
    const calls = [];
    if (isFn(item.onItemClick)) calls.push([`onItemClick${at}`, () => item.onItemClick(target.id)]);
    else if (isFn(item.onClick)) calls.push([`onClick${at}`, () => item.onClick(target.id)]);
    if (isFn(item.onGroupClick)) calls.push([`onGroupClick${at}`, () => item.onGroupClick([target])]);
    return calls;
  });

const invocationsFor = (scope, item, parent = null) => {
  const calls = INVOCATIONS[scope] ? INVOCATIONS[scope](item) : menuClicks(item, parent);

  // The portal ignores a navigation sub-item's own items, so there is nothing to click in them.
  if (scope === "ArticleNavigation" && parent) return calls;

  // A submenu child, or a navigation sub-item's card, is clicked by the same host code as its parent.
  for (const child of Array.isArray(item.items) ? item.items : [])
    for (const [name, run] of invocationsFor(scope, child ?? {}, item))
      calls.push([`> "${child?.key ?? child?.label ?? "?"}" ${name}`, run]);

  return calls;
};

export class RuntimeChecks extends Check {
  /** @param {{ bundleImportsResolvable: boolean }} archive - what the archive pass found */
  constructor(context, archive) {
    super(context);

    this.archive = archive;
    this.shapes = new ShapeChecks(context);
    this.report = { loaded: false, items: {}, networkTruncated: 0 };

    /** Every component the portal would render, with the selection its surface receives. */
    this.surfaces = [];
  }

  /** Deduplicated - the same component registered twice is one render. */
  #collectSurface(where, component, hasCurrentFile, contact = null) {
    if (!component) return;
    if (
      this.surfaces.some(
        (surface) =>
          surface.component === component && surface.hasCurrentFile === hasCurrentFile && surface.contact === contact,
      )
    )
      return;

    this.surfaces.push({ where, component, hasCurrentFile, contact });
  }

  async run() {
    if (!this.project.isBuilt) return;

    const plugin = await this.#loadModulePlugin();
    if (!plugin) return;

    this.report.loaded = true;

    for (const member of REQUIRED_PLUGIN_MEMBERS)
      if (plugin[member] === undefined)
        this.error("runtime", `IPlugin member ${member} is missing on the registered plugin`);

    const onLoadFailed = await this.#runOnLoadCallback(plugin);

    this.#checkStatus(plugin);

    for (const scope of this.project.scopes)
      await this.#checkScope(plugin, scope, onLoadFailed);
  }

  /** @returns the module's default export, or null when there is nothing to check. */
  async #loadModulePlugin() {
    if (!this.archive.bundleImportsResolvable) {
      this.warn(
        "runtime",
        "the bundle imports a package the portal does not provide (reported above), so it cannot be loaded here either - the runtime checks were skipped",
      );
      return null;
    }

    const hostModules = resolveHostModules(this.project);

    if (hostModules.missing.length) {
      this.warn(
        "runtime",
        `${hostModules.missing.join(", ")} ${hostModules.missing.length > 1 ? "are" : "is"} not installed in the project, so the bundle cannot be imported here - run npm install and validate again; the runtime checks were skipped`,
      );
      return null;
    }

    let plugin;

    try {
      plugin = await withTimeout(
        importModuleBundle(fs.readFileSync(this.project.bundlePath, "utf8"), hostModules),
        CALLBACK_TIMEOUT_MS,
        "importing dist/plugin.js",
      );
    } catch (e) {
      this.#reportLoadFailure(e);
      return null;
    }

    if (!plugin || typeof plugin !== "object") {
      this.error(
        "runtime",
        `dist/plugin.js has no default export - with "runtime": "${MODULE_RUNTIME}" the portal imports the bundle and reads \`default\`; export the plugin instance (export default plugin)`,
      );
      return null;
    }

    return plugin;
  }

  #reportLoadFailure(e) {
    const message = e?.message ?? "";

    if (isMissingHostApi(e))
      this.warn(
        "runtime",
        `the bundle needs a browser API the validator does not stub (${e.message}) - the runtime checks were skipped, so verify this one on a portal`,
      );
    else if (/inside a plugin component/.test(message))
      this.error(
        "runtime",
        `the bundle threw while loading: ${e.message}. Hooks only work inside the component ONLYOFFICE Apps renders; at module scope or inside a plain callback they throw, and the plugin never registers`,
      );
    else if (/Cannot find module 'react'/.test(message) && /docspace-plugin-sdk/.test(message))
      this.warn(
        "runtime",
        `the SDK could not find react from where it is installed (${message.split("\n")[0]}) - this happens when the SDK is linked from a checkout rather than installed from a tarball or npm, so its peer dependency resolves outside the project. Install it from a packed tarball (npm pack) to run the runtime checks; the portal itself is unaffected`,
      );
    else
      this.error(
        "runtime",
        `the bundle threw while loading: ${e.message}. Top-level code runs as soon as the portal loads the bundle, so nothing after that point is ever registered - the administrator's plugin card reads "Failed to load" with this message, users see nothing`,
      );
  }

  /** The portal awaits this during installation, so a throw aborts the plugin; only the administrator's plugin card shows it. */
  async #runOnLoadCallback(plugin) {
    try {
      await withTimeout(plugin.onLoadCallback?.(), CALLBACK_TIMEOUT_MS, "onLoadCallback");
      return false;
    } catch (e) {
      if (isMissingHostApi(e))
        this.warn(
          "runtime",
          `onLoadCallback needs a browser API the validator does not stub (${e.message}) - verify this one on a portal`,
        );
      else
        this.error(
          "runtime",
          `onLoadCallback threw: ${e.message}. The portal awaits it during installation, so a throw there aborts the plugin - no CSS, no items, nothing for users; the administrator's plugin card reads "Failed to initialize" with this message`,
        );

      return true;
    }
  }

  #checkStatus(plugin) {
    const status = plugin.getStatus?.();

    if (status === "hide")
      this.warn(
        "runtime",
        "getStatus() is hide after onLoadCallback - the portal registers no items and loads no CSS until it reads active again (after the stored settings arrive, after a settings save, or on Actions.updateStatus). Intentional only if the plugin hides itself until it is configured",
      );
    else if (status !== "active")
      this.error("runtime", `getStatus() returned "${status}", expected "active" or "hide"`);
  }

  async #checkScope(plugin, scope, onLoadFailed) {
    const contract = SCOPE_CONTRACT[scope];
    if (!contract) return;

    // The scopes that keep no map are satisfied by having their members.
    if (contract.members) {
      for (const member of contract.members)
        if (typeof plugin[member] !== "function")
          this.error("runtime", `scope "${scope}" requires ${member}() on the plugin instance`);

      if (scope === "Settings") this.#checkSettings(plugin);
      if (scope === "ArticleWidget") this.#checkArticleWidget(plugin);
      return;
    }

    const items = this.#readItemMap(plugin, contract);
    if (!items) return;

    const entries = [...items];
    this.report.items[scope] = entries.length;

    // With a failed onLoadCallback an empty map is a consequence, not a separate defect.
    if (entries.length === 0 && !onLoadFailed) this.#reportEmptyMap(scope, contract);

    for (const [key, item] of entries) {
      this.shapes.item(scope, contract, key, item);

      // The info panel's tabs and widgets are the item surfaces the portal renders over a selection.
      const overSelection = scope === "InfoPanel" || scope === "InfoPanelWidget";
      // A widget with contactTypes is over a file or a room only when it lists their types too.
      const contacts = scope === "InfoPanelWidget" ? contactsOf(item) : [];

      for (const contact of contacts)
        this.#collectSurface(`${scope} item "${key}" component`, item.component, false, contact);

      if (!contacts.length || item.filesType?.length)
        this.#collectSurface(`${scope} item "${key}" component`, item.component, overSelection);

      // A navigation sub-item is a page of its own.
      for (const child of Array.isArray(item.items) ? item.items : [])
        this.#collectSurface(`${scope} item "${key}" > "${child?.key}" component`, child?.component, overSelection);

      if (this.options.invoke) {
        await this.#invokeItemCallbacks(scope, key, item);
        await this.#invokeNotifications(scope, key, item);
        if (scope === "ItemBadge") await this.#invokeRoomBadges(key, item);
        if (scope === "FilesSelector") await this.#invokeFilesSection(`${scope} item "${key}"`, item);
      }
    }
  }

  #checkSettings(plugin) {
    let settings;

    try {
      settings = plugin.getAdminPluginSettings?.();
    } catch (e) {
      this.error("runtime", `getAdminPluginSettings() threw: ${e.message}`);
      return;
    }

    if (!settings) {
      this.error(
        "runtime",
        'scope "Settings" is declared but getAdminPluginSettings() returns nothing after onLoadCallback - call setAdminPluginSettings({ component: SettingsPage }) there, or the settings aside stays empty',
      );
      return;
    }

    this.shapes.settings(settings);
    this.#collectSurface("the settings component", settings.component, false);
  }

  #checkArticleWidget(plugin) {
    let widget;

    try {
      widget = plugin.getArticleWidgetItem();
    } catch (e) {
      this.error("runtime", `getArticleWidgetItem() threw: ${e.message}`);
      return;
    }

    if (!widget) {
      this.warn(
        "runtime",
        'scope "ArticleWidget" is declared but getArticleWidgetItem() returns nothing after onLoadCallback - the sidebar shows no widget until setArticleWidgetItem({ component }) is called and followed by Actions.updateArticleWidgetItem. Intentional only if the plugin sets it later, after its settings arrive',
      );
      return;
    }

    this.shapes.item("ArticleWidget", SCOPE_CONTRACT.ArticleWidget, "widget", widget);

    if (widget.component) this.#collectSurface("the article widget component", widget.component, false);
  }

  /** @returns the map, or null when the getter is unusable (already reported). */
  #readItemMap(plugin, contract) {
    let items;

    try {
      items = plugin[contract.getter]?.();
    } catch (e) {
      this.error("runtime", `${contract.getter}() threw: ${e.message}`);
      return null;
    }

    if (!(items instanceof Map) && !(items && typeof items.forEach === "function")) {
      this.error("runtime", `${contract.getter}() did not return a Map`);
      return null;
    }

    return items;
  }

  /** An empty map at load time is legitimate only if items are registered later and refreshed. */
  #reportEmptyMap(scope, contract) {
    const registersSomewhere = new RegExp(`\\b${contract.adder}\\s*\\(`).test(this.project.sourceText);

    if (registersSomewhere)
      this.warn(
        "runtime",
        `${contract.getter}() is empty after onLoadCallback - fine only if the plugin registers items later and then sends Actions.${contract.refresh}`,
      );
    else
      this.error(
        "runtime",
        `scope "${scope}" is declared but ${contract.adder}() is never called - register at least one item, or drop "${scope}" from scopes in package.json; as it stands the portal has nothing to render for it (a freshly scaffolded project reports this until its TODOs become items)`,
      );
  }

  /**
   * The surfaces a class-side click asks the portal to draw. A dialog opened this way has no
   * selection - the message carries none - while the media viewer is always about a file.
   */
  #collectMessageSurfaces(where, message) {
    if (!message || typeof message !== "object") return;

    this.#collectSurface(`${where} -> dialogBodyComponent`, message.modalDialogProps?.dialogBodyComponent, false);
    this.#collectSurface(`${where} -> mediaViewerProps.component`, message.mediaViewerProps?.component, true);
  }

  async #invokeItemCallbacks(scope, key, item) {
    for (const [name, run] of invocationsFor(scope, item)) {
      const where = `${scope} item "${key}" ${name}`;
      const fetchesBefore = network.attempts;
      let openedSurface = false;
      let threw = false;

      try {
        const result = await withTimeout(run(), CALLBACK_TIMEOUT_MS, where);
        this.shapes.message(where, result);
        this.#collectMessageSurfaces(where, result);
        await this.#invokeSelectorSections(where, result);
        // Read from the message, not from this.surfaces - a component collected once already
        // does not grow the list, and that is not the same as the click opening nothing.
        openedSurface = Boolean(
          result?.modalDialogProps?.dialogBodyComponent ?? result?.mediaViewerProps?.component,
        );
      } catch (e) {
        threw = true;

        if (/inside a plugin component/.test(e?.message ?? ""))
          this.error(
            "message",
            `${where} threw: ${e.message}. A class-side callback has no runtime context - read the id it is given, open a modal or a toast through the returned IMessage, and use the hooks inside the component instead`,
          );
        else if (network.attempts > fetchesBefore && (e?.message ?? "").includes(NETWORK_REFUSED))
          // The sandbox's own refusal escaped the callback, so on the portal any failed request
          // does the same: nothing wraps a class-side callback.
          this.error(
            "message",
            `${where} threw after its request failed: ${e.message}. Nothing catches a class-side callback, so on the portal this click does nothing and tells the user nothing whenever the request fails - catch it and return an error toast`,
          );
        else
          this.warn(
            "message",
            `${where} threw: ${e.message}. If it throws on the portal too, the click does nothing and tells the user nothing - nothing catches a class-side callback`,
          );
      }

      // A callback that threw took no failure path; its error above is the whole story.
      if (!threw) this.#reportNetworkTruncation(where, network.attempts - fetchesBefore, openedSurface);
    }
  }

  async #invokeRoomBadges(key, item) {
    for (const [roomId, badge] of Object.entries(item.rooms ?? {})) {
      if (!isFn(badge?.onClick)) continue;

      await this.#invokeCaught(`ItemBadge item "${key}" rooms["${roomId}"] onClick`, () => badge.onClick());
    }
  }

  /** The plugin's own sections of a files selector the click opens. */
  async #invokeSelectorSections(where, message) {
    const { type, props } = message?.selectorProps ?? {};
    if (type !== "files" || !Array.isArray(props?.sections)) return;

    const sections = props.sections.filter((section) => section && typeof section === "object");
    const picksFiles = ![undefined, FILTER_NONE, FILTER_FOLDERS_ONLY].includes(props.filterParam);
    const picks = picksFiles ? (props.isMultiSelect ? 2 : 1) : 0;

    this.shapes.filesSection.selector(where, { ...props, sections });

    for (const section of sections)
      await this.#invokeFilesSection(`${where} section "${section.key}"`, section, picks);
  }

  /**
   * What the window asks a section for: its top level, the next page of it, a new folder, then the
   * choice - onCopy of a FilesSelector item, onSubmit of a section in a selector the plugin opens.
   * `picks` is the number of files that selector lets the user pick.
   */
  async #invokeFilesSection(where, item, picks = 0) {
    const call = (name, run) =>
      this.#callCaught(`${where} ${name}`, run, "the user gets this text in an error toast");
    const root = { folderId: undefined, search: "", startIndex: 0 };

    let page = null;

    if (isFn(item.getItems)) {
      const first = await call("getItems", () => item.getItems(root));

      if (!first.threw) page = this.shapes.filesSection.page(`${where} getItems`, first.result);
      if (page?.hasNextPage && page.items.length > 0) {
        const next = await call("getItems for the second page", () => item.getItems({ ...root, startIndex: page.items.length }));

        if (!next.threw) this.shapes.filesSection.nextPage(`${where} getItems`, page, next.result);
      }
    }

    // The folder the user goes into: the first that opens, the top level without one, a made-up id when nothing was listed.
    const folder = page?.items.find((entry) => entry.itemType !== "file" && !entry.isDisabled);
    const folderId = page ? folder?.id : 1;

    if (isFn(item.onCreateFolder) && (folder || !page?.isCreateFolderDisabled)) {
      const at = `${where} onCreateFolder`;
      const created = await call("onCreateFolder", () => item.onCreateFolder({ folderId, label: "New folder" }));

      if (!created.threw) this.shapes.filesSection.created(at, created.result);
    }

    // Files are picked where they are listed, on the top level.
    const files = (page?.items ?? [])
      .filter((entry) => entry.itemType === "file" && !entry.isDisabled)
      .slice(0, picks)
      .map(({ id, label }) => ({ id, label }));
    const isRefused = page?.isSubmitDisabled && !files.length && (picks > 0 || !folder);
    const choice = { folderId: files.length ? undefined : folderId, folderTitle: "Folder" };
    const choices = {
      onCopy: { ...choice, items: [{ id: FILE_STUB.id, itemType: "file" }] },
      onSubmit: { ...choice, files, fileName: "", isChecked: false },
    };

    for (const [name, params] of Object.entries(choices)) {
      if (!isFn(item[name])) continue;

      const at = `${where} ${name}`;

      if (isRefused) {
        if (folder) this.info("runtime", `${at} was not checked - the top level has no file to pick; check it on a portal`);
        continue;
      }

      const chosen = await call(name, () => item[name](params));

      this.shapes.message(at, chosen.result);
      this.#collectMessageSurfaces(at, chosen.result);
    }
  }

  /** The panels of an item: its own and, on a navigation item, those of its sub-items. */
  async #invokeNotifications(scope, key, item) {
    const redraw = NOTIFICATION_REDRAW[scope];
    if (!redraw) return;

    const children = scope === "ArticleNavigation" && Array.isArray(item.items) ? item.items : [];
    const owners = [
      [`${scope} item "${key}"`, item],
      ...children.map((child) => [`${scope} item "${key}" > "${child?.key ?? child?.label ?? "?"}"`, child]),
    ];

    for (const [where, owner] of owners)
      if (owner?.notifications) await this.#invokePanel(`${where} notifications`, owner.notifications, redraw);
  }

  async #invokePanel(where, panel, { action, number }) {
    if (isFn(panel.onLoad)) {
      const load = await this.#callCaught(`${where}.onLoad`, () => panel.onLoad());

      if (!load.threw) {
        const notifications = this.shapes.notifications.loaded(`${where}.onLoad`, load.result);

        if (load.fetches && notifications?.length === 0)
          this.warn(
            "message",
            `${where}.onLoad returned no messages after its request failed - the user then reads that there is nothing new; let the error through, the portal catches it and says that something went wrong. The messages of a request that succeeds were not checked here`,
          );

        for (const [name, run] of messageClicks(notifications ?? [])) await this.#invokeCaught(`${where} ${name}`, run);
      }
    }

    if (!isFn(panel.onMarkAsRead)) return;

    const at = `${where}.onMarkAsRead`;
    const read = await this.#invokeCaught(at, () => panel.onMarkAsRead());

    if (!read.threw && !read.fetches && !read.result?.actions?.includes?.(action))
      this.warn(
        "message",
        `${at} returned no "${action}" - the number is the plugin's own, so the badge keeps it after the user has read everything; reset ${number} on the item and return that action`,
      );
  }

  /** A click whose errors the portal catches: what it returns is checked as any other message. */
  async #invokeCaught(where, run) {
    const call = await this.#callCaught(where, run);

    this.shapes.message(where, call.result);
    this.#collectMessageSurfaces(where, call.result);

    return call;
  }

  /**
   * One callback of a notification panel, of a room badge or of a section of the files selector. Unlike a
   * click on an item, the portal catches what it throws and shows a toast, so a refused request is
   * no defect here - only unchecked. `onThrow` says what the user gets.
   */
  async #callCaught(
    where,
    run,
    onThrow = `the user gets the portal's toast "Something went wrong" instead of the ${where.endsWith("onLoad") ? "messages" : "action"}`,
  ) {
    const fetchesBefore = network.attempts;
    const outcome = (rest) => ({ result: undefined, threw: false, fetches: network.attempts - fetchesBefore, ...rest });

    try {
      return outcome({ result: await withTimeout(run(), CALLBACK_TIMEOUT_MS, where) });
    } catch (e) {
      const message = e?.message ?? "";

      if (/inside a plugin component/.test(message))
        this.error(
          "message",
          `${where} threw: ${message}. A class-side callback has no runtime context - fetch and return an IMessage there, and use the hooks inside a component instead`,
        );
      else if (network.attempts > fetchesBefore || message.includes(NETWORK_REFUSED))
        this.info("runtime", `${where} was not checked past its request - the sandbox has no network; check it on a portal`);
      else if (isMissingHostApi(e))
        this.warn("runtime", `${where} needs a browser API the validator does not stub (${message}) - verify this one on a portal`);
      else
        this.warn(
          "message",
          `${where} threw: ${message}. If it throws on the portal too, ${onThrow}`,
        );

      return outcome({ threw: true });
    }
  }

  /**
   * A callback that reaches the network stops there and returns a toast, so a surface the real
   * click would have opened is never collected. Silence would read as "this click is covered".
   */
  #reportNetworkTruncation(where, fetches, openedSurface) {
    // A plugin whose clicks only ever toast has nothing hidden here, so it is not warned at.
    if (!fetches || openedSurface || !OPENS_A_SURFACE.test(this.project.sourceText)) return;

    this.report.networkTruncated += 1;

    this.warn(
      "runtime",
      `${where} called fetch ${fetches === 1 ? "once" : `${fetches} times`} and returned no surface - the sandbox has no network, so the callback took its failure path. If the real click opens a modal or the media viewer from that request, nothing of it was collected or rendered here: check that surface on a portal, or open it from the click and fetch from the component's effect instead`,
    );
  }
}
