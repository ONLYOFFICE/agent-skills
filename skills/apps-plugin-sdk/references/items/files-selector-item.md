# FilesSelector

A section of the plugin's own in the window where the user picks a folder to copy files to — the deals of a CRM, the folders of a cloud storage. It is listed after the portal's Files, Rooms and Forms. The portal draws the list, the breadcrumbs, the search and the buttons; the plugin returns the folders of its service and copies the files itself.

A window the plugin opens itself is another thing. There the same kind of section goes into [`sections`](../components/selector.md#sections-of-the-plugins-own) of the files selector, and a flat list of the plugin's own is `SelectorType.Base`. **Who starts decides**: the user has a file of the portal and wants it in the service — this scope; the user is in the plugin and picks a file or a place for it — `sections`.

| | |
|---|---|
| Types | `IFilesSelectorItem`, `IFilesSelectorPlugin` — in the installed SDK (`dist/interfaces/items/IFilesSelectorItem.d.ts`, `dist/interfaces/plugins/IFilesSelectorPlugin.d.ts`); the docs have no page for them yet |
| The loader reads | `getFilesSelectorItems()`, keyed by `key` |
| Role filter | `usersTypes` — [the filter field trap](common-fields.md#the-filter-field-trap) |
| Device filter | `devices` |
| People and groups filter | `users`, `groups` — as on [ArticleNavigation](article-navigation-item.md#showing-the-entry-to-some-people-only) |
| Surface | a section of the Copy window; no `component` |
| Redraw after a change | `updateFilesSelectorItems` ([actions.md](../react/actions.md#changing-an-item-from-a-component)); the change is visible the next time the window opens |

## Fields

Each field, with its type and a line, is in the installed SDK's `IFilesSelectorItem`; what the portal does beyond it:

- `icon` is drawn at 16×16. A shape with `fill="currentColor"` takes the color of the portal's own section icons; other colors are kept ([ui-kit.md](../ui-kit.md#icons-and-assets)).
- `getItems({ folderId, search, startIndex })` returns `{ items: [...] }`, one page of the open folder. `folderId` is `undefined` at the top level of the section, `search` is `""` when there is no search, and `startIndex` is the number of rows already loaded. **Start the page at `startIndex`**: rows that are already listed are skipped, so a plugin that ignores it never shows more than its first page. A page without rows ends the list, whatever `hasNextPage` says.
- An entry is a folder unless it has `itemType: "file"`. **A file is for reference only** in this window: it is grayed out and cannot be opened or picked. Return the files all the same — a folder with an empty `items` is shown as empty. The name of a file needs its extension, which picks the icon.
- `isSubmitDisabled` turns the copy button off in a folder that only leads to others. The top level usually needs it: without it the user can copy there, and `onCopy` gets `folderId: undefined`.
- `onCreateFolder({ folderId, label })` adds the **New folder** row to every folder but those returned with `isCreateFolderDisabled`. It has to **return the new folder**, `{ id, label }`: the portal puts it into the list from there and does not ask `getItems` again.
- `onCopy({ items, folderId, folderTitle })` returns an [`IMessage`](../react/actions.md). The window stays open with a loader on the button until it resolves, then closes.
- **Throw an `Error` with a text for the user** from any of the three: the portal shows the text as a toast. After `getItems` the user is back at the list of sections (when a search or a further page fails, the rows already listed stay), after `onCreateFolder` nothing is added, after `onCopy` the window stays open for another try. An `onCopy` that catches the error and returns an error toast closes the window instead.
- The filters are applied when the item is registered, like every item's — a changed list takes `updateFilesSelectorItems` (or the settings save that re-registers the plugin) to take effect. They hide the section, they do not protect the data behind it.

A portal before 4.1 skips the scope without a word, and the plugin's other scopes work as before.

## Where it renders

Only in the **Copy** window. **Not** when files are moved, not when they are copied from an encrypted room, and not in a selector a plugin opens with `Actions.showSelector`: that one lists only the [`sections`](../components/selector.md#sections-of-the-plugins-own) it was opened with. The first two have no plugin sections at all.

## Copying is the plugin's work

`items` are IDs, `{ id, itemType }`, and the portal copies nothing. For each of them the plugin asks the portal for the file, downloads its bytes and sends them to the service:

- The requests need the [`API`](../plugins/api-plugin.md) scope, and there are no hooks here: use `fetch` with `getAPI()`. How the bytes are read is in [A file's contents](../rest-api.md#a-files-contents-are-not-part-of-the-api).
- The service's origin has to be in `cspDomains` ([Third-party origins](../rest-api.md#third-party-origins)).
- **The selection may contain folders.** Walk them ([Walking a folder tree](../rest-api.md#walking-a-folder-tree)) or throw an error that says folders are not supported; do not skip them in silence.
- Copying that takes more than a few seconds should not hold the window: start it without waiting for it and return `Actions.addFloatingOperationsButton` ([Work that takes a while](../components/floating-operations-button.md#work-that-takes-a-while)).

## Example

```ts
const PAGE = 50;

export const crmSection: IFilesSelectorItem = {
  key: "my-plugin-crm",
  label: "CRM",
  icon: "crm.svg",

  getItems: async ({ folderId, search, startIndex }) => {
    const { entries, total } = await loadEntries({ parentId: folderId, search, startIndex, count: PAGE });

    return {
      items: entries.map(({ id, name, isFile }) => ({ id, label: name, itemType: isFile ? "file" : "folder" })),
      hasNextPage: startIndex + entries.length < total,
      isSubmitDisabled: folderId === undefined,
      isCreateFolderDisabled: folderId === undefined,
    };
  },

  onCreateFolder: async ({ folderId, label }) => {
    const { id, name } = await createCrmFolder(folderId, label);
    return { id, label: name };
  },

  onCopy: async ({ items, folderId, folderTitle }) => {
    if (items.some(({ itemType }) => itemType === "folder")) throw new Error(t("copy.noFolders"));

    for (const { id } of items) await uploadToCrm(await downloadFile(id), folderId);

    return {
      actions: [Actions.showToast],
      toastProps: [{ type: ToastType.success, title: tf("copy.done", { folder: folderTitle }) }],
    };
  },
};
// in onLoadCallback: this.addFilesSelectorItem(crmSection);
```

`loadEntries`, `createCrmFolder` and `uploadToCrm` are the plugin's own requests to the service, and each throws an `Error` with a translated text when the request fails; `downloadFile` reads a file of the portal as above.
