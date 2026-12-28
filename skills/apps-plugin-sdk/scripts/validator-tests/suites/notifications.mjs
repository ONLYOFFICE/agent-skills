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
 * The messages behind a badge: the ArticleBadge scope, badge and notifications of navigation
 * items and sub-items, and what their callbacks return under --invoke. And the notification card
 * a callback shows.
 */

import { manifestFor, mapScopePlugin, scopeSource } from "../fixtures.mjs";

const BADGES = { field: "badges", adder: "addArticleBadgeItem", getter: "getArticleBadgeItems" };
const PAGES = { field: "pages", adder: "addArticleNavigationItem", getter: "getArticleNavigationItems" };

const project = (slug, scope, members, items) => ({
  pkg: manifestFor(slug, "FixtureNotifications", { scopes: [scope] }),
  bundle: mapScopePlugin({
    ...members,
    prelude: `const list = (...notifications) => ({ onLoad: async () => ({ notifications }) });\n`,
    onLoadBody: items.map((item) => `{ const item = ${item}; this.${members.field}.set(item.key, item); }`).join("\n"),
  }),
  src: scopeSource(members),
});

const REFRESH_BADGES = `({ actions: ["update-article-badge-items"] })`;
const TOAST = `({ actions: ["show-toast"], toastProps: [{ type: "success", title: "ok" }] })`;

export const title = "badges, notification panels and cards";

export default ({ check, workspace }) => {
  const badge = (key, fields) => `{ key: "fixture-badge-${key}", section: "rooms", label: "Approvals", count: 1, notifications: list(), ${fields} }`;

  const good = workspace.validateProject(
    "badge",
    project("badge", "ArticleBadge", BADGES, [
      badge(
        "good",
        `notifications: {
          onLoad: async () => ({ notifications: [
            { id: "1", date: "2026-12-21T09:30:00Z", title: "Contract", text: "Waits for you", icon: "logo.svg", onClick: () => ${TOAST},
              attachments: [{ title: "a.docx", icon: "logo.svg", onClick: () => ${TOAST}, onLocationClick: async () => {} }] },
            { id: "2", date: "2026-12-20T09:30:00Z", title: "Kate Morgan", avatar: "", onClick: false },
          ] }),
          onMarkAsRead: async () => ${REFRESH_BADGES},
        }`,
      ),
      badge("empty", `count: 0, section: "ai-hub"`),
    ]),
    "--invoke",
  );

  check(
    "ArticleBadge is a known scope and its messages, attachments and mark as read pass",
    good.ok && !good.errorCodes.includes("pkg.scopes") && !good.hasFindingMentioning("fixture-badge-"),
    good.messageSummary,
  );

  const shapes = workspace.validateProject(
    "badge-shapes",
    project("badge-shapes", "ArticleBadge", BADGES, [
      badge("private", `section: "private"`),
      badge("words", `count: "many"`),
      badge("silent", `notifications: undefined`),
      badge("list", `notifications: []`),
      badge("mark", `notifications: { ...list(), onMarkAsRead: ${REFRESH_BADGES} }`),
    ]),
  );

  check(
    "a badge item without messages, with an unknown section or a count that is not a number is an error",
    shapes.errorsMention('ArticleBadge item "fixture-badge-private" section "private" is not a section with a badge') &&
      shapes.errorsMention('ArticleBadge item "fixture-badge-words" count "many" is not a number') &&
      shapes.errorsMention('ArticleBadge item "fixture-badge-silent" has no notifications'),
    shapes.messageSummary,
  );
  check(
    "a panel without onLoad, or with an onMarkAsRead that is not a function, is an error",
    shapes.errorsMention('"fixture-badge-list" notifications has no onLoad function') &&
      shapes.errorsMention('"fixture-badge-mark" notifications onMarkAsRead is not a function'),
    shapes.messageSummary,
  );

  const loaded = workspace.validateProject(
    "badge-loaded",
    project("badge-loaded", "ArticleBadge", BADGES, [
      badge("array", `notifications: { onLoad: async () => [{ id: "1", date: "2026-12-21", title: "A" }] }`),
      badge(
        "messages",
        `notifications: list(
          null,
          { id: "same", date: "2026-12-21", title: "A" },
          { id: "same", date: "yesterday", title: "" },
          { id: "3", date: "2026-12-21", title: { name: "Kate" }, icon: "https://example.com/kate.png", attachments: [{ icon: "nope.svg" }] },
          { id: "4", date: "2026-12-21", title: "Kate", avatar: "logo.svg" },
          { date: "2026-12-21", title: "B", onClick: ${TOAST}, attachments: {} },
        )`,
      ),
      badge("clicks", `notifications: list({ id: "1", date: "2026-12-21", title: "A", onClick: () => ({ actions: ["navigate"] }),
        attachments: [{ title: "a.docx", onLocationClick: async () => ({ actions: ["showToast"] }) }] })`),
      badge("keeps", `notifications: { ...list(), onMarkAsRead: () => ${TOAST} }`),
      badge("throws", `notifications: { onLoad: async () => { throw new Error("no list"); } }`),
    ]),
    "--invoke",
  );

  check(
    "onLoad that returns anything but { notifications: [...] } is an error",
    loaded.errorsMention('"fixture-badge-array" notifications.onLoad did not return { notifications: [...] }'),
    loaded.messageSummary,
  );
  check(
    "a message is checked field by field: id, date, title, icon, avatar, attachments",
    loaded.errorsMention("notifications[0] is null, not a message") &&
      loaded.errorsMention('two messages with the id "same"') &&
      loaded.errorsMention('message "same" date "yesterday" is not a date') &&
      loaded.errorsMention('message "same" has no title') &&
      loaded.errorsMention('message "3" title is an object') &&
      loaded.errorsMention('message "3" icon "https://example.com/kate.png" is not in assets/') &&
      loaded.errorsMention('message "3" attachments[0] has no title') &&
      loaded.errorsMention('message "3" attachments[0] icon "nope.svg" is not in assets/') &&
      loaded.errorsMention('message "4" avatar "logo.svg" is a file from assets/') &&
      loaded.errorsMention('message "5" has no id') &&
      loaded.errorsMention('message "5" onClick is not a function') &&
      loaded.errorsMention('message "5" attachments is not an array'),
    loaded.messageSummary,
  );
  check(
    "clicks on a message and on its attachment are invoked and what they return is checked",
    loaded.errorsMention('message "1" onClick returns action "navigate" without navigatePath') &&
      loaded.errorsMention('message "1" attachment "a.docx" onLocationClick returns action "showToast"'),
    loaded.messageSummary,
  );
  check(
    "mark as read that does not redraw the number is warned about",
    loaded.warningsMention('"fixture-badge-keeps" notifications.onMarkAsRead returned no "update-article-badge-items"'),
    loaded.messageSummary,
  );
  check(
    "an onLoad that throws is warned about as the portal's own toast, not as an uncaught click",
    loaded.warningsMention('"fixture-badge-throws" notifications.onLoad threw: no list. If it throws on the portal too, the user gets the portal\'s toast') &&
      !loaded.mentions("nothing catches a class-side callback"),
    loaded.messageSummary,
  );

  const network = workspace.validateProject(
    "badge-network",
    project("badge-network", "ArticleBadge", BADGES, [
      badge("lets-through", `notifications: {
        onLoad: async () => { const r = await fetch("https://portal.example.com/list"); return { notifications: await r.json() }; },
        onMarkAsRead: async () => { await fetch("https://portal.example.com/read", { method: "POST" }); return ${REFRESH_BADGES}; } }`),
      badge("rewords", `notifications: { onLoad: async () => { try { await fetch("https://portal.example.com/list"); } catch { throw new Error("The list is not available"); } } }`),
      badge("toasts", `notifications: { onLoad: async () => { try { await fetch("https://portal.example.com/list"); } catch { return { actions: ["show-toast"], toastProps: [{ type: "error", title: "failed" }] }; } } }`),
      badge("swallows", `notifications: { onLoad: async () => { try { await fetch("https://portal.example.com/list"); } catch {} return { notifications: [] }; } }`),
    ]),
    "--invoke",
  );

  check(
    "a request that fails in onLoad or mark as read is reported as unchecked, not as a defect",
    !network.errorsMention(`"fixture-badge-lets-through" notifications`) &&
      !network.warningsMention(`"fixture-badge-lets-through" notifications`) &&
      network.mentions('"fixture-badge-lets-through" notifications.onLoad was not checked past its request') &&
      network.mentions('"fixture-badge-rewords" notifications.onLoad was not checked past its request') &&
      !network.warningsMention('"fixture-badge-rewords" notifications'),
    network.messageSummary,
  );
  check(
    "an onLoad that returns a toast instead of the list is reported once, as a failed load",
    network.errorsMention('"fixture-badge-toasts" notifications.onLoad did not return { notifications: [...] }') &&
      !network.warningsMention('"fixture-badge-toasts" notifications'),
    network.messageSummary,
  );
  check(
    "an onLoad that turns a failed request into an empty list is warned about",
    network.warningsMention('"fixture-badge-swallows" notifications.onLoad returned no messages after its request failed'),
    network.messageSummary,
  );

  const page = (key, fields, prefix = "fixture-nav-badge") => `{ key: "${prefix}-${key}", label: "Chat", icon: "logo.svg", component: () => null, ${fields} }`;

  const nav = workspace.validateProject(
    "nav-badge",
    project("nav-badge", "ArticleNavigation", PAGES, [
      page("good", `badge: 2, notifications: { ...list({ id: "1", date: "2026-12-21", title: "A" }), onMarkAsRead: () => ({ actions: ["update-article-navigation-items"] }) }`),
      page("counter", `badge: "9+", notifications: null`),
      page("parent", `badge: 1, notifications: list(), items: [
        ${page("child", `badge: 1, notifications: { ...list({ id: "1", date: "never", title: "A" }), onMarkAsRead: () => ${REFRESH_BADGES} }`)},
      ]`),
    ]),
    "--invoke",
  );

  check(
    "a navigation item with a counter, with or without messages, passes",
    !nav.hasFindingMentioning("fixture-nav-badge-good") && !nav.hasFindingMentioning("fixture-nav-badge-counter"),
    nav.messageSummary,
  );
  check(
    "a sub-item's messages are loaded and checked, and its number is redrawn by the navigation action",
    nav.errorsMention('"fixture-nav-badge-parent" > "fixture-nav-badge-child" notifications.onLoad message "1" date "never" is not a date') &&
      nav.warningsMention('> "fixture-nav-badge-child" notifications.onMarkAsRead returned no "update-article-navigation-items"'),
    nav.messageSummary,
  );

  const unreachable = workspace.validateProject(
    "nav-unreachable",
    project("nav-unreachable", "ArticleNavigation", PAGES, [
      `{ key: "fixture-nav-unreachable-page", label: "Chat", icon: "logo.svg", component: () => null, notifications: list() }`,
    ]),
  );

  check(
    "messages of a navigation item that never gets a badge are warned about, since nothing opens them",
    unreachable.warningsMention('"fixture-nav-unreachable-page" has notifications but no badge'),
    unreachable.messageSummary,
  );

  const clicked = (key, message) =>
    page(key, `badge: 1, notifications: list({ id: "1", date: "2026-12-21", title: "A", onClick: () => (${message}) })`, "fixture-card");
  const card = (key, props) => clicked(key, `{ actions: ["show-notification-card"], notificationCardProps: ${props} }`);

  const cards = workspace.validateProject(
    "card",
    project("card", "ArticleNavigation", PAGES, [
      card(
        "good",
        `{ id: "call-1", title: "Kate is calling", text: "Video call", avatar: "", timeout: 30000, onClose: async () => {},
          buttons: [{ label: "Accept", primary: true, onClick: () => ${TOAST} }, { label: "Decline" }] }`,
      ),
      card("none", `undefined`),
      card("list", `null`),
      card("bare", `{ text: { from: "Kate" }, icon: "nope.svg", avatar: "logo.svg", timeout: 30, onClose: ${TOAST} }`),
      card("buttons", `{ id: "1", title: "A", buttons: [{ label: "Yes" }, { onClick: ${TOAST} }, null] }`),
      card("object", `{ id: "1", title: { name: "Kate" }, buttons: {} }`),
      clicked("close", `{ actions: ["close-notification-card"] }`),
    ]),
    "--invoke",
  );

  check("a notification card with two buttons passes", !cards.hasFindingMentioning("fixture-card-good"), cards.messageSummary);
  check(
    "showing a card without the card, or closing one without its id, is an error",
    cards.errorsMention('returns action "show-notification-card" without notificationCardProps') &&
      cards.errorsMention('returns action "close-notification-card" without notificationCardId') &&
      cards.errorsMention("notificationCardProps is null, not a card"),
    cards.messageSummary,
  );
  check(
    "a card is checked field by field: id, title, text, icon, avatar, timeout, onClose",
    cards.errorsMention("notificationCardProps has no id") &&
      cards.errorsMention("notificationCardProps has no title") &&
      cards.errorsMention("notificationCardProps text is an object") &&
      cards.errorsMention("the portal leaves the whole card out") &&
      cards.errorsMention('notificationCardProps icon "nope.svg" is not in assets/') &&
      cards.errorsMention('notificationCardProps avatar "logo.svg" is a file from assets/') &&
      cards.errorsMention("notificationCardProps onClose is not a function") &&
      cards.warningsMention("notificationCardProps timeout is 30"),
    cards.messageSummary,
  );
  check(
    "a third button, one without a label, one that is null and buttons that are not a list are errors",
    cards.errorsMention("notificationCardProps has 3 buttons") &&
      cards.errorsMention("notificationCardProps buttons[1] has no label") &&
      cards.errorsMention("notificationCardProps buttons[1] onClick is not a function") &&
      cards.errorsMention("notificationCardProps buttons[2] is null, not a button") &&
      cards.errorsMention("notificationCardProps buttons is not an array"),
    cards.messageSummary,
  );
};
