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
 * The sections of the FilesSelector scope: the item, and under --invoke the pages it lists, the
 * folder it creates and the message of a copy. The same for the sections of a selector the plugin opens.
 */

import { contextMenuPlugin, contextMenuSource, manifestFor, mapScopePlugin, scopeSource } from "../fixtures.mjs";

const SECTIONS = { field: "sections", adder: "addFilesSelectorItem", getter: "getFilesSelectorItems" };

const TOAST = `({ actions: ["show-toast"], toastProps: [{ type: "success", title: "ok" }] })`;

const project = (slug, items) => ({
  pkg: manifestFor(slug, "FixtureFilesSelector", { scopes: ["FilesSelector"] }),
  bundle: mapScopePlugin({
    ...SECTIONS,
    onLoadBody: Object.entries(items)
      .map(
        ([key, fields]) =>
          `this.sections.set("fixture-section-${key}", { key: "fixture-section-${key}", label: "CRM", icon: "logo.svg", onCopy: async () => ${TOAST}, ${fields} });`,
      )
      .join("\n"),
  }),
  src: scopeSource(SECTIONS),
});

/** A menu item that opens a files selector with these props and sections, all of it source text. */
const selectorProject = (slug, props, sections) => ({
  pkg: manifestFor(slug, "FixtureGood"),
  bundle: contextMenuPlugin({
    click: `return { actions: ["show-selector"], selectorProps: { type: "files", props: { ${props}, sections: [${sections}] } } };`,
  }),
  src: contextMenuSource(),
});

const rows = (from, count) => `Array.from({ length: ${count} }, (_, i) => ({ id: i + ${from}, label: "Deal " + (i + ${from}) }))`;

export const title = "sections of the files selector";

export default ({ check, workspace }) => {
  const good = workspace.validateProject(
    "section",
    project("section", {
      good: `
        getItems: async ({ folderId, search, startIndex }) => ({
          items: startIndex === 0
            ? [{ id: 1, label: "Offer.docx", itemType: "file" }, { id: 2, label: "Closed", isDisabled: true }, { id: 1, label: "Deals", icon: "logo.svg" }]
            : ${rows(10, 3)},
          hasNextPage: startIndex === 0,
          isSubmitDisabled: folderId === undefined,
        }),
        onCreateFolder: async ({ folderId, label }) => ({ id: folderId + "-new", label }),
        onCopy: async ({ items, folderId, folderTitle }) => {
          if (folderId !== 1 || items[0].itemType !== "file" || !folderTitle) throw new Error("wrong copy");
          return ${TOAST};
        }`,
      empty: `getItems: () => ({ items: [], isSubmitDisabled: true }), onCopy: () => { throw new Error("nowhere to copy"); }`,
    }),
    "--invoke",
  );

  check(
    "FilesSelector is a known scope, and a section with pages, files, a new folder and a copy passes",
    good.ok && !good.errorCodes.includes("pkg.scopes") && !good.hasFindingMentioning("fixture-section-"),
    good.messageSummary,
  );

  const shapes = workspace.validateProject(
    "section-shapes",
    project("section-shapes", {
      incomplete: `getItems: undefined, onCopy: undefined, icon: "nope.svg"`,
      values: `getItems: { items: [] }, onCopy: ${TOAST}, onCreateFolder: true`,
      filter: `getItems: () => ({ items: [] }), usersType: ["Owner"]`,
    }),
  );

  check(
    "a section without its callbacks, with values in their place, or with the wrong filter is an error",
    shapes.errorsMention('"fixture-section-incomplete" has no getItems') &&
      shapes.errorsMention('"fixture-section-incomplete" has no onCopy') &&
      shapes.errorsMention('"fixture-section-incomplete" icon "nope.svg" is not in assets/') &&
      shapes.errorsMention('"fixture-section-values" getItems is not a function') &&
      shapes.errorsMention('"fixture-section-values" onCopy is not a function') &&
      shapes.errorsMention('"fixture-section-values" onCreateFolder is not a function') &&
      shapes.errorsMention('"fixture-section-filter" uses usersType but the host reads usersTypes'),
    shapes.messageSummary,
  );

  const listed = workspace.validateProject(
    "section-listed",
    project("section-listed", {
      list: `getItems: async () => [{ id: 1, label: "Deals" }]`,
      broken: `getItems: async () => ({ items: [null, { label: "Deals" }, { id: 2 }, { id: 3, label: "A", itemType: "room" }, { id: 4, label: "B", icon: "nope.svg" }, { id: 5, label: "C" }, { id: 5, label: "D" }] })`,
      repeats: `getItems: async () => ({ items: ${rows(1, 5)}, hasNextPage: true })`,
      endless: `getItems: async () => ({ items: [], hasNextPage: true })`,
      forgets: `getItems: async () => ({ items: ${rows(1, 1)} }), onCreateFolder: async () => {}`,
      message: `getItems: async () => ({ items: ${rows(1, 1)} }), onCopy: async () => ({ actions: ["navigate"] })`,
    }),
    "--invoke",
  );

  check(
    "a result that is not a page is an error",
    listed.errorsMention('"fixture-section-list" getItems did not return { items: [...] }'),
    listed.messageSummary,
  );
  check(
    "every row is checked: id, label, itemType, icon, a repeated id",
    listed.errorsMention('"fixture-section-broken" getItems items[0] is null, not a folder or a file') &&
      listed.errorsMention('items[1] "Deals" has no id') &&
      listed.errorsMention('items[2] "2" label is not a text') &&
      listed.errorsMention('items[3] "A" itemType is "room"') &&
      listed.errorsMention('items[4] "B" icon "nope.svg" is not in assets/') &&
      listed.errorsMention('"fixture-section-broken" getItems returns two folders with the id "5"'),
    listed.messageSummary,
  );
  check(
    "a section that ignores startIndex, or promises more after an empty page, is reported",
    listed.errorsMention('"fixture-section-repeats" getItems returned the first page again for startIndex 5') &&
      listed.warningsMention('"fixture-section-endless" getItems returned hasNextPage without items'),
    listed.messageSummary,
  );
  check(
    "a new folder that is not returned and a copy message without its payload are errors",
    listed.errorsMention('"fixture-section-forgets" onCreateFolder did not return the new folder') &&
      listed.errorsMention('"fixture-section-message" onCopy returns action "navigate" without navigatePath'),
    listed.messageSummary,
  );

  const failing = workspace.validateProject(
    "section-failing",
    project("section-failing", {
      offline: `
        getItems: async () => { await fetch("https://crm.example.com/deals"); return { items: [] }; },
        onCopy: async () => { await fetch("https://crm.example.com/copy"); }`,
      throws: `getItems: async () => { throw new Error("Sign in to CRM"); }`,
    }),
    "--invoke",
  );

  check(
    "a request that fails is reported as unchecked, and a text that is thrown as the toast of the user",
    failing.mentions('"fixture-section-offline" getItems was not checked past its request') &&
      failing.mentions('"fixture-section-offline" onCopy was not checked past its request') &&
      !failing.errorsMention('"fixture-section-offline"') &&
      failing.warningsMention('"fixture-section-throws" getItems threw: Sign in to CRM. If it throws on the portal too, the user gets this text in an error toast'),
    failing.messageSummary,
  );

  const ROOT_LEVEL = `openRoot: true, withBreadCrumbs: true, filterParam: 3`;
  const picked = workspace.validateProject(
    "section-picked",
    selectorProject(
      "section-picked",
      ROOT_LEVEL,
      `{
        key: "files", label: "CRM", icon: "logo.svg",
        getItems: async () => ({ items: [{ id: 1, label: "Deals" }, { id: 7, label: "Offer.docx", itemType: "file" }], isSubmitDisabled: true }),
        onSubmit: async ({ folderId, files, fileName, isChecked }) => {
          if (folderId !== undefined || files.map(({ id }) => id).join() !== "7" || fileName !== "" || isChecked !== false) throw new Error("wrong choice");
          return { actions: ["close-selector"] };
        },
      }, {
        key: "folders", label: "CRM", icon: "logo.svg",
        getItems: async () => ({ items: [{ id: 1, label: "Deals" }], isSubmitDisabled: true }),
        onSubmit: ({ files }) => ({ actions: ["close-selector"], id: files[0].id }),
      }`,
    ),
    "--invoke",
  );

  check(
    "a section of a selector the plugin opens gets the file the user picked, and is not asked where nothing can be picked",
    picked.ok &&
      !picked.mentions('section "files"') &&
      !picked.warningsMention('section "folders"') &&
      picked.mentions('section "folders" onSubmit was not checked - the top level has no file to pick'),
    picked.messageSummary,
  );

  const foldersOnly = workspace.validateProject(
    "section-folders-only",
    selectorProject(
      "section-folders-only",
      `openRoot: true, filterParam: 2`,
      `{
        key: "save", label: "CRM", icon: "logo.svg",
        getItems: async () => ({ items: [{ id: 7, label: "Offer.docx", itemType: "file" }, { id: 1, label: "Deals" }] }),
        onSubmit: async ({ folderId, files }) => {
          if (folderId !== 1 || files.length > 0) throw new Error("wrong choice");
          return { actions: ["close-selector"] };
        },
      }`,
    ),
    "--invoke",
  );

  check(
    "a section of a selector that picks folders gets the open folder and no file",
    foldersOnly.ok && !foldersOnly.mentions('section "save"'),
    foldersOnly.messageSummary,
  );

  const several = workspace.validateProject(
    "section-several",
    selectorProject(
      "section-several",
      `${ROOT_LEVEL}, isMultiSelect: true`,
      `{
        key: "attach", label: "CRM", icon: "logo.svg",
        getItems: async () => ({ items: [7, 8, 9].map((id) => ({ id, label: id + ".docx", itemType: "file" })), isSubmitDisabled: true }),
        onSubmit: async ({ files }) => {
          if (files.length < 2) throw new Error("wrong choice");
          return { actions: ["close-selector"] };
        },
      }`,
    ),
    "--invoke",
  );

  check(
    "a section of a selector with isMultiSelect gets several files",
    several.ok && !several.mentions('section "attach"'),
    several.messageSummary,
  );

  const wrong = workspace.validateProject(
    "section-wrong",
    selectorProject(
      "section-wrong",
      `withSearch: true`,
      `{ key: "crm", label: "CRM", icon: "nope.svg", getItems: async () => [], onSubmit: async () => ({ actions: ["navigate"] }) },
       { key: "crm", label: "CRM", icon: "logo.svg", getItems: async () => ({ items: [] }), onCopy: async () => {} }`,
    ),
    "--invoke",
  );

  check(
    "a section nobody can reach, a repeated key, a missing onSubmit, a wrong icon, page and message are reported",
    wrong.warningsMention("without openRoot or withBreadCrumbs") &&
      wrong.errorsMention('section "crm" is in the selector twice') &&
      wrong.errorsMention('section "crm" has no onSubmit') &&
      wrong.errorsMention('section "crm" icon "nope.svg" is not in assets/') &&
      wrong.errorsMention('section "crm" getItems did not return { items: [...] }') &&
      wrong.errorsMention('section "crm" onSubmit returns action "navigate" without navigatePath'),
    wrong.messageSummary,
  );
};
