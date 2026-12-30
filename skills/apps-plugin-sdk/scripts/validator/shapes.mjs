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
 * The shapes the host reads at runtime - items, returned messages, the React components they
 * carry - checked against real values from the imported bundle. Deprecated declarative fields
 * are recognised and warned about, not walked.
 */

import {
  ACTION_PAYLOAD,
  BADGE_SECTIONS,
  CONTACT_TYPES,
  DEVICES,
  EVENT_TYPES,
  KNOWN_ACTIONS,
  SECTIONS,
  SETTINGS_SECTIONS,
  THEME_BASES,
  THEME_ROLES,
  USER_ROLES,
  USERS_TYPES,
} from "../contract.mjs";
import { Check } from "./findings.mjs";
import { FilesSectionShapes } from "./files-section-shapes.mjs";
import { NotificationShapes } from "./notification-shapes.mjs";

/** Both role enums' values: the portal matches a UserRole value as well as a UsersType one. */
const ROLE_VALUES = [...new Set([...USERS_TYPES, ...USER_ROLES])];

/** The scopes whose items carry a submenu of the same interface in `items`. */
const SUBMENU_SCOPES = ["ContextMenu", "MainButton"];
const SIDEBAR_SCOPES = ["ArticleNavigation", "ArticleWidget"];
const CONTACT_SCOPES = ["ContextMenu", "InfoPanelWidget"];
/** What narrows an item for files and rooms and is not read in Contacts. */
const FILE_FILTERS = ["fileExt", "filesExsts", "roomType", "security", "itemSecurity", "tabs"];
const WIDGET_TABS = ["info_members", "info_history", "info_details", "info_share", "info_metadata"];

/** The sidebar fills every path and circle in its own color; these shapes keep the color they were drawn in. */
const UNRECOLORED_SHAPE_TAG = /<(rect|ellipse|polygon|polyline|line)\b/;
const STROKE_ATTRIBUTE = /\bstroke\s*=\s*["'](?!\s*none\s*["'])[^"']+["']/;

/** The scopes whose key is the last segment of a page address. */
const KEY_ADDRESS = {
  ArticleNavigation: "/p/<key>",
  ProfileTab: "/profile/p/<key>",
  SettingsTab: "/portal-settings/<section>/p/<key>",
};

/** Actions whose setter belongs to a mounted element: from an item callback they do nothing. */
const ITEM_IGNORED_ACTIONS = ["update-props", "update-context", "update-create-dialog-modal"];

/** `Actions.showModal` is "show-modal": the enum key is the usual mistake. */
const asActionValue = (key) =>
  `${key}`.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** A function, or a memo/forwardRef object - never a JSX *element* (`component: <Panel />`). */
export const isReactComponent = (value) =>
  typeof value === "function" ||
  (value !== null &&
    typeof value === "object" &&
    "$$typeof" in value &&
    !("props" in value));

const isPlainObject = (value) => Object.prototype.toString.call(value) === "[object Object]";

const isReactElement = (value) =>
  value !== null &&
  typeof value === "object" &&
  "type" in value &&
  "props" in value;

export class ShapeChecks extends Check {
  /** The keys of this plugin's navigation items and sub-items: each is a page under its key. */
  #pageKeys = new Set();

  constructor(context) {
    super(context);

    this.notifications = new NotificationShapes(context);
    this.filesSection = new FilesSectionShapes(context);
  }

  /** One registered item, against the contract of the scope that registered it. */
  item(scope, contract, key, item) {
    this.#entry(`${scope} item "${key}"`, scope, contract, key, item);
  }

  /** An item, or with `parent` an ArticleNavigation sub-item - the portal stores it as an item of its own. */
  #entry(where, scope, contract, key, item, parent) {
    for (const field of contract.required)
      if (item[field] === undefined)
        this.error("item", `${where} has no ${field}`);

    if (contract.oneOf) this.#checkOneOf(where, contract.oneOf, item);
    if (contract.deprecated) this.#checkDeprecatedFields(where, contract, item);

    if (item.component !== undefined) this.#component(where, item.component);

    this.#checkFilters(where, scope, contract, item);
    this.#checkIcon(where, item);
    this.#checkScopeSpecifics(where, scope, item, key, parent);
    this.#checkKeyIsUrlSegment(where, scope, key);

    if (SUBMENU_SCOPES.includes(scope)) this.#checkMenuEntry(where, scope, contract, item);

    if (scope === "ArticleNavigation") {
      this.#checkPageKeyIsFree(where, key);
      if (!parent) this.#checkSubItems(where, contract, item);
    }

    // A scope keyed by extension has no room for a prefix.
    if (contract.key === "key") {
      if (scope !== "Theme") this.#checkKeyIsNamespaced(where, key);
    } else if (typeof item.extension === "string" && key !== item.extension)
      this.error(
        "item",
        `${where} is stored under a key other than its extension "${item.extension}" - the portal draws the icon from extension but finds the click by key, so the file shows the plugin's icon and opens as if no plugin owned it; key the map by the extension`,
      );
  }

  #checkPageKeyIsFree(where, key) {
    if (typeof key !== "string") return;

    if (this.#pageKeys.has(key))
      this.error(
        "item",
        `${where} repeats the key "${key}" of another item or sub-item of this plugin - the portal stores each as a page under its key, so only one of them is shown: an item before a sub-item, else the first sub-item; give each its own key`,
      );

    this.#pageKeys.add(key);
  }

  /**
   * ArticleNavigation sub-items: one level under their parent, each checked as the item the
   * portal stores it as, with the parent's appears when it has none.
   */
  #checkSubItems(where, contract, item) {
    if (item.items === undefined) return;

    if (!Array.isArray(item.items)) {
      this.error(
        "item",
        `${where} items is not an array - the portal reads sub-items only from an array, so none of them is drawn`,
      );
      return;
    }

    const parentSections = item.appears ?? SECTIONS.filter((section) => section !== "DeveloperTools");

    for (const [index, child] of item.items.entries()) {
      if (!child || typeof child !== "object") {
        this.warn(
          "item",
          `${where} items[${index}] is ${child === null ? "null" : JSON.stringify(child) ?? typeof child}, not a sub-item - the portal skips it, and the SDK type takes sub-items only; build a conditional list with .filter(Boolean) instead of leaving \`isAdmin && item\` in it`,
        );
        continue;
      }

      const at = `${where} > "${child.key ?? child.label ?? "?"}"`;

      this.#entry(at, "ArticleNavigation", contract, child.key, child, item);

      if (child.items !== undefined)
        this.warn(
          "item",
          `${at} has items of its own, which the portal ignores - the sidebar menu is two levels deep, so those entries and their pages do not exist; list them in the top-level item's items instead`,
        );

      if (!Array.isArray(child.appears) || !Array.isArray(parentSections)) continue;

      for (const section of child.appears)
        if (SECTIONS.includes(section) && !parentSections.includes(section))
          this.warn(
            "item",
            `${at} appears lists ${section}, where its parent is not shown - a sub-item stays within its parent's sections, so it has neither an entry nor a page there`,
          );
    }
  }

  #checkFilters(where, scope, contract, entry) {
    if (!contract.filter) {
      for (const field of ["usersType", "usersTypes", "devices", "users", "groups"])
        if (entry[field] !== undefined)
          this.warn(
            "item",
            `${where} sets ${field}, which the portal does not read on ${scope} - the item goes to everyone the plugin is offered to`,
          );
      return;
    }

    this.#checkFilterFieldName(where, scope, contract, entry);

    this.#filterValues(where, contract.filter, entry[contract.filter]);
    this.#filterValues(where, "devices", entry.devices);

    if (CONTACT_SCOPES.includes(scope) && entry.contactTypes !== undefined)
      this.#checkContactTypes(where, entry);
  }

  #checkContactTypes(where, entry) {
    const { contactTypes } = entry;
    const isForFiles = (entry.fileType ?? entry.filesType)?.length > 0;

    if (!Array.isArray(contactTypes)) {
      this.error("item", `${where} contactTypes must be an array of ContactType values`);
      return;
    }

    if (contactTypes.length === 0 && !isForFiles)
      this.error(
        "item",
        `${where} contactTypes is an empty array - it names nobody in Contacts, and an item with contactTypes shows for files and rooms only when it lists their types too; leave contactTypes out of an item that is not for Contacts`,
      );

    for (const type of contactTypes)
      if (!CONTACT_TYPES.includes(type))
        this.error(
          "item",
          `${where} contactTypes contains "${type}", which is not a ContactType value (${CONTACT_TYPES.join(", ")}) - it matches nobody in Contacts`,
        );

    if (isForFiles) return;

    for (const field of FILE_FILTERS)
      if (entry[field] !== undefined)
        this.warn(
          "item",
          `${where} sets ${field}, which the portal does not check in Contacts - the item is shown for everyone its contactTypes name`,
        );
  }

  #checkChildContacts(where, child, parent) {
    if (!Array.isArray(child.contactTypes)) return;

    for (const type of child.contactTypes)
      if (CONTACT_TYPES.includes(type) && !parent.contactTypes?.includes(type))
        this.warn(
          "item",
          `${where} contactTypes lists ${type}, where its parent is not shown - a submenu child is only where its parent is, so add ${type} to the contactTypes of the parent`,
        );
  }

  #checkIcon(where, entry) {
    if (
      typeof entry.icon === "string" &&
      !this.project.assetNames.includes(entry.icon)
    )
      this.error("item", `${where} icon "${entry.icon}" is not in assets/`);
  }

  /** The sidebar draws an icon at 16x16 and fills its paths and circles with the color of the entries around it. */
  #checkSidebarIcon(where, icon) {
    const svg = this.project.readAssetText(icon);
    if (svg === null) return;

    if (!/\bviewBox\s*=/.test(svg))
      this.warn(
        "item",
        `${where} icon "${icon}" has no viewBox - the sidebar draws it at 16x16 and crops an icon without one instead of scaling it`,
      );

    if (STROKE_ATTRIBUTE.test(svg))
      this.warn(
        "item",
        `${where} icon "${icon}" is drawn with a stroke - the sidebar fills every path and circle in its own color, whatever fill they carry, so an outline turns into a solid shape; draw the icon with filled paths and circles`,
      );

    const unrecolored = UNRECOLORED_SHAPE_TAG.exec(svg)?.[1];
    if (unrecolored)
      this.warn(
        "item",
        `${where} icon "${icon}" draws a <${unrecolored}> - the sidebar recolors only path and circle, so any other shape keeps its own color beside the entries, on the dark theme too; draw it as a path`,
      );
  }

  /** A ContextMenu or MainButton entry, parent or child: how it is clicked, and its submenu. */
  #checkMenuEntry(where, scope, contract, entry) {
    this.#checkClickable(where, scope, entry);
    this.#checkDeprecatedClick(where, scope, entry);

    if (entry.items?.some((child) => child?.items?.length))
      this.warn(
        "item",
        scope === "ContextMenu"
          ? `${where} nests deeper than 2 levels - the SDK types leave items off a child, and the portal keeps the children of the first such child only, so the others render as entries that do nothing; keep the submenu one level deep`
          : `${where} nests deeper than 2 levels - the SDK types leave items off a child, and the portal drops a child's items, so it renders as an entry that does nothing; keep the submenu one level deep`,
      );

    this.#checkSubmenu(where, scope, contract, entry);
  }

  /**
   * An entry the host can click: a ContextMenu group action through onGroupClick and nothing
   * else, any other entry through onItemClick (or the deprecated onClick), a parent through its
   * children.
   */
  #checkClickable(where, scope, entry) {
    if (scope === "ContextMenu" && entry.isGroupAction) {
      if (!entry.onGroupClick)
        this.error(
          "item",
          `${where} is a group action but has no onGroupClick - the host calls nothing else for a multi-selection`,
        );
      return;
    }

    if (entry.onItemClick || entry.onClick || entry.items) return;

    this.error(
      "item",
      scope === "ContextMenu" && entry.onGroupClick
        ? `${where} has only onGroupClick but is not marked isGroupAction - the host calls onItemClick for a single selection, so the click does nothing`
        : `${where} has neither onItemClick nor nested items - the entry is drawn and does nothing`,
    );
  }

  /** `onClick` still works on these two scopes, as the deprecated spelling of `onItemClick`. */
  #checkDeprecatedClick(where, scope, item) {
    if (item.onClick !== undefined)
      this.warn(
        "deprecated",
        `${where} uses onClick, which SDK 3 deprecates for ${scope} items - name it onItemClick; the portal passes the same argument${item.onItemClick !== undefined ? ", and beside onItemClick it is never called" : ""}`,
      );
  }

  /**
   * A submenu child is an item of the same interface, clicked by the same host code - so it can
   * carry every mistake its parent can. A ContextMenu child is filtered like its parent; a
   * MainButton child is not, its filters are copied in unread, so their values are moot.
   */
  #checkSubmenu(where, scope, contract, parent) {
    if (!Array.isArray(parent.items)) return;

    for (const child of parent.items) {
      if (!child || typeof child !== "object") continue;

      const at = `${where} > "${child.key ?? child.label ?? "?"}"`;

      if (scope === "MainButton") this.#warnUnreadFilters(at, child);
      else {
        this.#checkFilters(at, scope, contract, child);
        this.#checkChildContacts(at, child, parent);
      }

      this.#checkIcon(at, child);
      this.#checkMenuEntry(at, scope, contract, child);
    }
  }

  /** Either spelling: neither is read on a MainButton child. */
  #warnUnreadFilters(where, child) {
    for (const field of ["usersType", "usersTypes", "devices"])
      if (child[field] !== undefined)
        this.warn(
          "item",
          `${where} sets ${field}, which the portal reads on the parent only - the child is shown to everyone its parent is shown to; make it a top-level item to filter it`,
        );
  }

  #checkOneOf(where, alternatives, item) {
    const present = alternatives.filter((field) => item[field] !== undefined);

    if (present.length === 0)
      this.error(
        "item",
        `${where} has neither ${alternatives.join(" nor ")} - the portal has nothing to render for it`,
      );
    else if (present.length > 1)
      this.warn(
        "item",
        `${where} has both ${present.join(" and ")} - the portal renders ${present[0]} and ignores the rest`,
      );
  }

  #checkDeprecatedFields(where, contract, item) {
    for (const field of contract.deprecated)
      if (item[field] !== undefined)
        this.warn(
          "deprecated",
          `${where} uses ${field}, which SDK 3 deprecates - a React component passed as \`component\` replaces it (and loads its own data in a useEffect). The declarative tree is not checked here`,
        );
  }

  #component(where, value) {
    if (isReactComponent(value)) return;

    if (isReactElement(value))
      this.error(
        "item",
        `${where} component is a JSX element (<Something />) - ONLYOFFICE Apps expects the component itself (component: Something), which it renders with the plugin runtime in context`,
      );
    else
      this.error(
        "item",
        `${where} component is ${typeof value}, not a React component - the portal calls it as a function during render`,
      );
  }

  /** The host reads a different field name per scope; the wrong one is skipped in silence. */
  #checkFilterFieldName(where, scope, contract, item) {
    const wrongFilter =
      contract.filter === "usersTypes" ? "usersType" : "usersTypes";

    if (item[wrongFilter] !== undefined)
      this.error(
        "item",
        `${where} uses ${wrongFilter} but the host reads ${contract.filter} for ${scope} - the filter is silently ignored`,
      );
  }

  #checkScopeSpecifics(where, scope, item, key, parent) {
    if (scope === "Theme") this.#checkTheme(where, key, item);

    if (
      scope === "SettingsTab" &&
      item.section !== undefined &&
      !SETTINGS_SECTIONS.includes(item.section)
    )
      this.error(
        "item",
        `${where} section "${item.section}" is not a SettingsSection value (${SETTINGS_SECTIONS.join(", ")}) - the tab shows in no section`,
      );

    if (scope === "ArticleBadge") this.#checkArticleBadge(where, item);
    if (scope === "ItemBadge" && item.rooms !== undefined) this.#checkRoomBadges(where, item.rooms);
    if (scope === "FilesSelector") this.filesSection.item(where, item);

    // The portal reads a falsy one on a navigation item as a badge without messages.
    if (scope === "ArticleBadge" ? item.notifications !== undefined : scope === "ArticleNavigation" && item.notifications)
      this.notifications.panel(where, item.notifications);

    if (
      scope === "ArticleNavigation" &&
      item.notifications &&
      item.badge === undefined &&
      !/\bbadge\b/.test(this.project.sourceText)
    )
      this.warn(
        "item",
        `${where} has notifications but no badge, and nothing in the source sets one - the panel opens from the badge only, so nobody can reach the messages; set badge to the number of unread ones`,
      );

    if (scope === "EventListener" && !EVENT_TYPES.includes(item.eventType))
      this.error(
        "item",
        `${where} eventType "${item.eventType}" is not a known Events value`,
      );

    if (
      scope === "File" &&
      typeof item.extension === "string" &&
      !item.extension.startsWith(".")
    )
      this.error(
        "item",
        `${where} extension "${item.extension}" has no leading dot - the portal compares it with the file's extension, dot included, so it never owns a file`,
      );

    if (
      SIDEBAR_SCOPES.includes(scope) &&
      typeof item.icon === "string" &&
      !item.icon.toLowerCase().endsWith(".svg")
    )
      this.error(
        "item",
        `${where} icon "${item.icon}" is not an SVG - the sidebar inlines the icon as SVG markup, so any other format draws an empty slot`,
      );
    else if (SIDEBAR_SCOPES.includes(scope) && typeof item.icon === "string")
      this.#checkSidebarIcon(where, item.icon);

    if (SIDEBAR_SCOPES.includes(scope) && item.appears !== undefined) {
      if (!Array.isArray(item.appears))
        this.error(
          "item",
          `${where} appears must be an array of Section values`,
        );
      else if (item.appears.length === 0)
        this.error(
          "item",
          `${where} appears is an empty array - the entry is shown in no section at all; leave appears out to show it in Files, Accounts and Settings`,
        );
      else
        for (const section of item.appears)
          if (!SECTIONS.includes(section))
            this.error(
              "item",
              `${where} appears contains "${section}", which is not a Section value (${SECTIONS.join(", ")}) - it matches no section, so the entry is missing from the one it was meant for`,
            );
    }

    if (scope === "InfoPanelWidget" && item.tabs !== undefined)
      this.#checkWidgetTabs(where, item.tabs);

    if (scope === "ContextMenu" && item.contactTypes !== undefined && item.fileType === undefined)
      this.warn(
        "item",
        `${where} has contactTypes but no fileType - portal 4.1 shows it in Contacts only, but an older portal does not read contactTypes and shows it for every file, folder and room, whose id the click then gets; set fileType: [] on an item that is only for Contacts`,
      );

    const appears = item.appears ?? parent?.appears;

    if (
      scope === "ArticleNavigation" &&
      item.developerToolsCard !== undefined &&
      !(Array.isArray(appears) && appears.includes("DeveloperTools"))
    )
      this.error(
        "item",
        `${where} has a developerToolsCard but appears does not list DeveloperTools${parent && item.appears === undefined ? " (a sub-item without appears takes its parent's)" : ""} - the portal draws no card for an item that Developer Tools does not show`,
      );
  }

  #checkArticleBadge(where, item) {
    if (item.section !== undefined && !BADGE_SECTIONS.includes(item.section))
      this.error(
        "item",
        `${where} section "${item.section}" is not a section with a badge (${BADGE_SECTIONS.join(", ")}) - the messages show nowhere`,
      );

    if (item.count !== undefined && Number.isNaN(Number(item.count)))
      this.error(
        "item",
        `${where} count "${item.count}" is not a number - the portal adds it to the section's badge and leaves out an item whose count is not above 0, so the messages never show`,
      );
  }

  #checkRoomBadges(where, rooms) {
    if (!isPlainObject(rooms)) {
      this.error(
        "item",
        `${where} rooms is not a plain object - the portal looks a badge up as rooms[roomId], so ${rooms instanceof Map ? "a Map shows none of them; fill an object, rooms[roomId] = badge" : "none of them is shown; key the badges by the room ID"}`,
      );
      return;
    }

    for (const [roomId, badge] of Object.entries(rooms)) this.#checkRoomBadge(`${where} rooms["${roomId}"]`, badge);
  }

  #checkRoomBadge(where, badge) {
    if (badge === null || typeof badge !== "object") {
      this.error(
        "item",
        `${where} is ${badge === null ? "null" : typeof badge}, not a badge - the portal draws nothing for this room; leave a room without a badge out of rooms`,
      );
      return;
    }

    for (const field of ["icon", "tooltip"])
      if (typeof badge[field] !== "string" || badge[field].trim() === "")
        this.error("item", `${where} has no ${field} - the portal does not draw a badge without ${field === "icon" ? "an icon" : "a tooltip"}`);

    this.#checkIcon(where, badge);

    if (typeof badge.icon === "string" && this.project.assetNames.includes(badge.icon) && !badge.icon.toLowerCase().endsWith(".svg"))
      this.warn(
        "item",
        `${where} icon "${badge.icon}" is not an SVG - the portal fills the shape of the icon with one color, so a picture with a background becomes a solid square`,
      );

    if (badge.label !== undefined && !["string", "number"].includes(typeof badge.label))
      this.error("item", `${where} label is ${badge.label === null ? "null" : typeof badge.label}, not a string or a number - the badge shows its icon only`);

    if (badge.onClick !== undefined && typeof badge.onClick !== "function")
      this.error("item", `${where} onClick is not a function - the badge is only a mark and does not react to a click`);
  }

  #checkWidgetTabs(where, tabs) {
    if (!Array.isArray(tabs)) {
      this.error(
        "item",
        `${where} tabs is not an array - the portal ignores it and shows the widget on every portal tab; list the tabs in an array`,
      );
      return;
    }

    if (tabs.length === 0)
      this.error(
        "item",
        `${where} tabs is an empty array - the widget is shown on no tab at all; leave tabs out to show it on every portal tab`,
      );

    for (const tab of tabs)
      if (!WIDGET_TABS.includes(tab))
        this.error(
          "item",
          `${where} tabs contains "${tab}", which is not a portal tab (${WIDGET_TABS.join(", ")}) - it never matches; plugin tabs show no widgets either, so a block meant for a plugin's own tab goes into that tab's component`,
        );
  }

  /** A key that is also a page address should read as one URL segment. */
  #checkKeyIsUrlSegment(where, scope, key) {
    const address = KEY_ADDRESS[scope];

    if (!address || typeof key !== "string" || /^[A-Za-z0-9-]+$/.test(key))
      return;

    this.warn(
      "item",
      scope === "ArticleNavigation"
        ? `${where} key is not letters, digits and hyphens - the key is the page address ${address}: a portal before 4.1 puts it there as is, so a "/", "?" or "#" in it breaks the link, and a navigate("${address}") of the plugin's own has to encodeURIComponent it; use letters, digits and hyphens only`
        : `${where} key is not letters, digits and hyphens - the key is the tab address ${address}: the portal encodes it there, but a navigate("${address}") of the plugin's own has to encodeURIComponent it, or it opens another address; use letters, digits and hyphens only`,
    );
  }

  #checkTheme(where, key, item) {
    if (item.key !== undefined) {
      if (typeof item.key !== "string" || item.key.trim() === "") {
        this.error(
          "item",
          `${where} key is empty or not a string - the portal shows no card for a theme without a key`,
        );
      } else {
        if (key !== item.key)
          this.error(
            "item",
            `${where} is stored under a key other than its key "${item.key}" - key the map by the theme's key`,
          );

        const pluginSlug = this.project.manifest.name;
        if (pluginSlug && `${pluginSlug}:${item.key}`.length > 255)
          this.error(
            "item",
            `${where} variant "${pluginSlug}:${item.key}" exceeds 255 characters - the server rejects pluginTheme values longer than 255 characters`,
          );
      }
    }

    if (item.label !== undefined && (typeof item.label !== "string" || item.label.trim() === ""))
      this.error(
        "item",
        `${where} label is empty or not a string - the portal shows no card for a theme without a label`,
      );

    if (item.base !== undefined && !THEME_BASES.includes(item.base))
      this.error(
        "item",
        `${where} base "${item.base}" is not a ThemeBase value (${THEME_BASES.join(", ")}) - the portal shows no card for it`,
      );

    const { palette } = item;
    if (palette === undefined) return;

    if (palette === null || typeof palette !== "object" || Array.isArray(palette)) {
      this.error(
        "item",
        `${where} palette is not an object - the theme repaints nothing and looks exactly like its base`,
      );
      return;
    }

    const definedRoles = Object.keys(palette).filter(
      (role) => palette[role] !== undefined,
    );

    for (const role of definedRoles) {
      if (!THEME_ROLES.includes(role))
        this.warn(
          "item",
          `${where} palette has "${role}", which is not a role the portal repaints (${THEME_ROLES.join(", ")}) - it is ignored`,
        );
      else if (typeof palette[role] !== "string" || palette[role].trim() === "")
        this.error(
          "item",
          `${where} palette ${role} is not a CSS color string - the portal skips it and keeps the base's color for that role`,
        );
    }

    if (!definedRoles.some((role) => THEME_ROLES.includes(role)))
      this.warn(
        "item",
        `${where} palette sets no role the portal repaints - the theme looks exactly like its base`,
      );
  }

  /** Item keys share one host-wide map per scope, across every installed plugin. */
  #checkKeyIsNamespaced(where, key) {
    const pluginSlug = this.project.manifest.name;

    if (
      pluginSlug &&
      typeof key === "string" &&
      key !== pluginSlug &&
      !key.startsWith(`${pluginSlug}-`)
    )
      this.warn(
        "item",
        `${where} key is not namespaced - prefix it with "${pluginSlug}-", the manifest's name spelled exactly as it appears there (not pluginName, and not a squashed slug of it). Item keys share one host-wide map per scope, so a generic key collides with another plugin's and one evicts the other`,
      );
  }

  #filterValues(where, field, value) {
    if (value === undefined) return;

    if (!Array.isArray(value)) {
      this.error("item", `${where} ${field} must be an array`);
      return;
    }

    if (value.length === 0) {
      this.error(
        "item",
        `${where} ${field} is an empty array - the host shows the item only to a value the list contains, so it is filtered out for everyone; leave ${field} out to show it to all`,
      );
      return;
    }

    const allowed = field === "devices" ? DEVICES : ROLE_VALUES;

    for (const entry of value)
      if (!allowed.includes(entry))
        this.error(
          "item",
          `${where} ${field} contains "${entry}", which is not a valid value (${allowed.join(", ")}) - the host compares these exactly, so the item is filtered out for everyone`,
        );
  }

  /** The ISettings object the settings aside renders. */
  settings(settings) {
    const where = "the Settings page";

    if (settings.component === undefined && settings.settings === undefined) {
      this.error(
        "item",
        `${where} has neither component nor settings - the settings aside opens on an empty block`,
      );
      return;
    }

    if (settings.component !== undefined)
      this.#component(where, settings.component);

    for (const field of ["settings", "onLoad"])
      if (settings[field] !== undefined)
        this.warn(
          "deprecated",
          `${where} uses ${field}, which SDK 3 deprecates - pass a React component as \`component\`; it loads with usePluginSettings().load() and saves through setSaveButton()`,
        );
  }

  /**
   * An IMessage as an item's callback returned it - a menu click, a file click, an event
   * handler: known actions, their payloads, and the actions such a callback cannot carry.
   */
  message(where, message) {
    if (message === undefined || message === null) return;

    if (!Array.isArray(message.actions)) {
      this.warn(
        "message",
        `${where} returned a message without an actions array`,
      );
      return;
    }

    // The installed SDK is the authority on which action strings exist.
    const validActions = this.project.sdkActions.length
      ? this.project.sdkActions
      : KNOWN_ACTIONS;

    for (const action of message.actions) {
      if (!validActions.includes(action)) {
        const asValue = asActionValue(action);

        this.error(
          "message",
          `${where} returns action "${action}", which is not an Actions value${
            validActions.includes(asValue)
              ? ` - that looks like the enum key; the value is "${asValue}"`
              : ""
          }. The host matches on the string, so it does nothing`,
        );
        continue;
      }

      const payloadField = ACTION_PAYLOAD[action];
      if (payloadField && message[payloadField] === undefined)
        this.error(
          "message",
          `${where} returns action "${action}" without ${payloadField} - the host silently skips it`,
        );

      if (action === "open-info-panel" && message.infoPanelTab === undefined)
        this.warn(
          "message",
          `${where} returns "open-info-panel" without infoPanelTab - the panel opens on no tab, stores an invalid view and loses the user's remembered one; pass the tab (the key of your own info panel item, or "info_details")`,
        );

      if (ITEM_IGNORED_ACTIONS.includes(action))
        this.warn(
          "message",
          `${where} returns "${action}", which the portal ignores from this callback - ${action === "update-create-dialog-modal" ? "it works only from the create dialog's own onSave, onError, onChange and onSelect" : "it works only from an element of an SDK 2 declarative tree"}`,
        );
    }

    if (message.modalDialogProps !== undefined)
      this.#modal(where, message.modalDialogProps);
    if (message.mediaViewerProps !== undefined)
      this.#mediaViewer(where, message.mediaViewerProps);
    if (message.notificationCardProps !== undefined)
      this.notifications.card(where, message.notificationCardProps);
  }

  /** IModalDialog: a React body via dialogBodyComponent, or the deprecated dialogBody - never neither. */
  #modal(where, modal) {
    if (!modal || typeof modal !== "object") return;

    const hasComponent = modal.dialogBodyComponent !== undefined;
    const hasBody = modal.dialogBody !== undefined;

    if (!hasComponent && !hasBody) {
      this.error(
        "message",
        `${where} opens a modal with neither dialogBodyComponent nor dialogBody - the dialog opens empty`,
      );
      return;
    }

    if (hasComponent) {
      this.#component(`${where} modal`, modal.dialogBodyComponent);

      if (hasBody)
        this.warn(
          "message",
          `${where} opens a modal with both dialogBodyComponent and dialogBody - the component wins and the tree is ignored`,
        );

      if (modal.dialogFooter !== undefined)
        this.warn(
          "deprecated",
          `${where} opens a React modal with a declarative dialogFooter - a React dialog has no footer slot; render the buttons inside dialogBodyComponent`,
        );

      return;
    }

    this.warn(
      "deprecated",
      `${where} opens a modal with a declarative dialogBody, which SDK 3 deprecates - pass a React component as dialogBodyComponent instead. The tree is not checked here`,
    );

    if (typeof modal.onClose !== "function")
      this.error(
        "message",
        `${where} opens a declarative modal without onClose - the close button does nothing`,
      );
  }

  /** IMediaViewer: a React `component`, or the deprecated `content` box. */
  #mediaViewer(where, viewer) {
    if (!viewer || typeof viewer !== "object") return;

    if (viewer.component === undefined && viewer.content === undefined) {
      this.error(
        "message",
        `${where} opens the media viewer with neither component nor content - the portal shows the file itself if it is an image or a video, and a bare header otherwise`,
      );
      return;
    }

    if (viewer.component !== undefined)
      this.#component(`${where} media viewer`, viewer.component);
    else
      this.warn(
        "deprecated",
        `${where} opens the media viewer with a declarative content box, which SDK 3 deprecates - pass a React component as \`component\`; it reads the file with useCurrentFile()`,
      );
  }
}
