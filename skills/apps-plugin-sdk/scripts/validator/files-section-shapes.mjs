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
 * A section of the files selector, registered in the FilesSelector scope or passed in the `sections`
 * of a selector the plugin opens, and what its getItems and onCreateFolder returned under --invoke.
 */

import { Check } from "./findings.mjs";

const isObject = (value) => value !== null && typeof value === "object";
const isMissing = (value) => value === undefined || value === null || value === "";

/** The fields of a section in the props of a selector; those of an item are in the scope's contract. */
const SECTION_FIELDS = ["key", "label", "icon", "getItems", "onSubmit"];

/** The portal tells the rows apart by id, the folders and the files each on their own. */
const rowKey = ({ id, itemType }) => `${itemType === "file" ? "file" : "folder"} ${typeof id} ${id}`;

export class FilesSectionShapes extends Check {
  item(where, item) {
    const consequences = {
      getItems: "opening the section gives an error toast and returns to the list of sections",
      onCopy: "the copy button gives an error toast and copies nothing",
      onSubmit: "the button of the selector gives an error toast and the plugin gets no choice",
      onCreateFolder: "a new folder ends in an error toast",
    };

    for (const [field, consequence] of Object.entries(consequences))
      if (item[field] !== undefined && typeof item[field] !== "function")
        this.error("item", `${where} ${field} is not a function - ${consequence}`);
  }

  /** The sections of a files selector the plugin opens; `props` are those of the selector. */
  selector(where, { sections, openRoot, withBreadCrumbs }) {
    if (!openRoot && !withBreadCrumbs)
      this.warn(
        "message",
        `${where} opens a files selector with sections but without openRoot or withBreadCrumbs - the sections are on the root level, and the user has no way to it`,
      );

    const keys = new Set();

    for (const section of sections) {
      const at = `${where} section "${section.key ?? section.label ?? "?"}"`;

      for (const field of SECTION_FIELDS)
        if (section[field] === undefined) this.error("message", `${at} has no ${field}`);

      if (typeof section.icon === "string" && !this.project.assetNames.includes(section.icon))
        this.error("message", `${at} icon "${section.icon}" is not in assets/`);

      if (section.key !== undefined && keys.has(section.key))
        this.error("message", `${at} is in the selector twice - the portal tells the sections apart by key`);

      keys.add(section.key);
      this.item(at, section);
    }
  }

  /** @returns the page with its usable rows, or null when the result is not a page at all. */
  page(where, result) {
    if (!Array.isArray(result?.items)) {
      this.error(
        "message",
        `${where} did not return { items: [...] } - opening the section gives an error toast and returns to the list of sections; return an empty array for an empty folder, and throw an Error with a text for the user when the request fails`,
      );
      return null;
    }

    const seen = new Set();

    for (const [index, entry] of result.items.entries()) {
      if (!this.#entry(`${where} items[${index}]`, entry)) continue;

      if (seen.has(rowKey(entry)))
        this.error(
          "message",
          `${where} returns two ${entry.itemType === "file" ? "files" : "folders"} with the id "${entry.id}" - the portal tells the rows apart by it and may draw one of them twice or not at all`,
        );

      seen.add(rowKey(entry));
    }

    if (result.hasNextPage && result.items.length === 0)
      this.warn("message", `${where} returned hasNextPage without items - the portal does not ask for more after an empty page`);

    return { ...result, items: result.items.filter(isObject) };
  }

  /** The page after `first`, asked for with a startIndex of its own. */
  nextPage(where, first, result) {
    const next = this.page(`${where} for the second page`, result);
    const listed = new Set(first.items.map(rowKey));

    if (next?.items.length > 0 && next.items.every((entry) => listed.has(rowKey(entry))))
      this.error(
        "message",
        `${where} returned the first page again for startIndex ${first.items.length} - the portal skips rows it has, so the folder never shows more than its first page; start the list at startIndex`,
      );
  }

  created(where, folder) {
    if (isObject(folder)) this.#entry(where, folder);
    else
      this.error(
        "message",
        `${where} did not return the new folder - the user gets an error toast although the folder was created; return { id, label }`,
      );
  }

  #entry(where, entry) {
    if (!isObject(entry)) {
      this.error(
        "message",
        `${where} is ${entry}, not a folder or a file - the portal drops the whole page with an error toast; build a conditional list with .filter(Boolean)`,
      );
      return false;
    }

    const at = `${where} "${entry.label ?? entry.id ?? "?"}"`;

    if (isMissing(entry.id)) this.error("message", `${at} has no id - the folder comes back in folderId without it, and the portal tells the rows apart by it`);

    if (typeof entry.label !== "string" || entry.label === "")
      this.error("message", `${at} label is not a text - the row has no name, and a file without one drops the whole page with an error toast`);

    if (entry.itemType !== undefined && !["file", "folder"].includes(entry.itemType))
      this.error("message", `${at} itemType is ${JSON.stringify(entry.itemType)}, not "file" or "folder" - the portal lists it as a folder the user can go into`);

    if (typeof entry.icon === "string" && entry.icon !== "" && !this.project.assetNames.includes(entry.icon))
      this.error("message", `${at} icon "${entry.icon}" is not in assets/ - the row shows a broken image; leave icon out for the portal's folder and file icons`);

    return true;
  }
}
