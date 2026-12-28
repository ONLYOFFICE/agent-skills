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
 * The state badges on rooms: the ItemBadge scope, the badge of each room, and what a click on
 * one returns under --invoke.
 */

import { manifestFor, mapScopePlugin, scopeSource } from "../fixtures.mjs";

const BADGES = { field: "roomBadges", adder: "addItemBadgeItem", getter: "getItemBadgeItems" };

const TOAST = `({ actions: ["show-toast"], toastProps: [{ type: "success", title: "ok" }] })`;

const project = (slug, items) => ({
  pkg: manifestFor(slug, "FixtureItemBadges", { scopes: ["ItemBadge"] }),
  bundle: mapScopePlugin({
    ...BADGES,
    onLoadBody: Object.entries(items)
      .map(([key, rooms]) => `this.roomBadges.set("fixture-room-badges-${key}", { key: "fixture-room-badges-${key}", rooms: ${rooms} });`)
      .join("\n"),
  }),
  src: scopeSource(BADGES),
  assets: ["logo.svg", "photo.png"],
});

const badge = (fields = "") => `{ icon: "logo.svg", tooltip: "Meeting is running", ${fields} }`;

export const title = "badges on rooms";

export default ({ check, workspace }) => {
  const good = workspace.validateProject(
    "room-badges",
    project("room-badges", {
      good: `{ 63: ${badge(`label: 3, onClick: async () => ${TOAST}`)}, "sbox-1": ${badge()} }`,
      empty: `{}`,
    }),
    "--invoke",
  );

  check(
    "ItemBadge is a known scope, and badges with and without a label or a click pass",
    good.ok && !good.errorCodes.includes("pkg.scopes") && !good.hasFindingMentioning("fixture-room-badges-"),
    good.messageSummary,
  );

  const shapes = workspace.validateProject(
    "room-badges-shapes",
    project("room-badges-shapes", {
      none: `undefined`,
      map: `new Map([[63, ${badge()}]])`,
      list: `[${badge()}]`,
      broken: `{
        1: null,
        2: { tooltip: "Meeting" },
        3: { icon: "nope.svg", tooltip: " " },
        4: ${badge(`icon: "photo.png"`)},
        5: ${badge(`label: null`)},
        6: ${badge(`onClick: ${TOAST}`)},
      }`,
    }),
  );

  check(
    "an item without rooms, or with rooms in a Map or an array, is an error",
    shapes.errorsMention('ItemBadge item "fixture-room-badges-none" has no rooms') &&
      shapes.errorsMention('"fixture-room-badges-map" rooms is not a plain object') &&
      shapes.errorsMention("fill an object, rooms[roomId] = badge") &&
      shapes.errorsMention('"fixture-room-badges-list" rooms is not a plain object'),
    shapes.messageSummary,
  );
  check(
    "a badge is checked field by field: icon, tooltip, label, onClick",
    shapes.errorsMention('rooms["1"] is null, not a badge') &&
      shapes.errorsMention('rooms["2"] has no icon') &&
      shapes.errorsMention('rooms["3"] icon "nope.svg" is not in assets/') &&
      shapes.errorsMention('rooms["3"] has no tooltip') &&
      shapes.warningsMention('rooms["4"] icon "photo.png" is not an SVG') &&
      shapes.errorsMention('rooms["5"] label is null') &&
      shapes.errorsMention('rooms["6"] onClick is not a function'),
    shapes.messageSummary,
  );

  const clicks = workspace.validateProject(
    "room-badges-clicks",
    project("room-badges-clicks", {
      clicks: `{
        1: ${badge(`onClick: () => ({ actions: ["navigate"] })`)},
        2: ${badge(`onClick: () => { throw new Error("no meeting"); }`)},
        3: ${badge(`onClick: async () => { await fetch("https://portal.example.com/join"); }`)},
      }`,
    }),
    "--invoke",
  );

  check(
    "a click on a badge is invoked and the message it returns is checked",
    clicks.errorsMention('rooms["1"] onClick returns action "navigate" without navigatePath'),
    clicks.messageSummary,
  );
  check(
    "a click that throws is warned about as the portal's own toast, a refused request only as unchecked",
    clicks.warningsMention('rooms["2"] onClick threw: no meeting. If it throws on the portal too, the user gets the portal\'s toast') &&
      clicks.mentions('rooms["3"] onClick was not checked past its request') &&
      !clicks.errorsMention('rooms["3"] onClick') &&
      !clicks.mentions("nothing catches a class-side callback"),
    clicks.messageSummary,
  );
};
