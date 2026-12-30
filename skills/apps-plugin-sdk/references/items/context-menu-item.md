# ContextMenu

An action on a selected file, folder or room, and on portal 4.1 also on a [person or a group in Contacts](#people-and-groups-in-contacts).

| | |
|---|---|
| Types | [`IContextMenuItem`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/items/IContextMenuItem.md), [`IContextMenuPlugin`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/plugins/IContextMenuPlugin.md) |
| The loader reads | `getContextMenuItems()`, keyed by `key` |
| Role filter | `usersTypes` — [the filter field trap](common-fields.md#the-filter-field-trap) |
| Surface | none — a click may open a modal ([modal-dialog.md](../components/modal-dialog.md)) |
| Redraw after a change | `updateContextMenuItems` ([actions.md](../react/actions.md#changing-an-item-from-a-component)) |

## Fields

Each field, with its type and a line, is on [`IContextMenuItem`](https://api.onlyoffice.com/docspace/plugins-sdk/usage-sdk/coding-plugin/interfaces/items/IContextMenuItem.md); what the portal does beyond it:

- Without `placement`, plugin items land in the menu's **"More options"** group behind a separator, in registration order. Filters are evaluated when the menu opens. Items never show in Trash, on an **archived** room, on an encrypted or private entry, in Privacy, or in a form-filling room and anything inside it.
- **`fileType` sorts files three ways:** a file the portal views as an image is `image`, one it plays is `video`, and `file` is every other file — a `file` item never appears on a `.png` or an `.mp4`. (The info panel counts images and videos as files too; the two surfaces disagree.)
- **`fileExt` without `fileType` also matches folders and rooms** — the extension test is skipped for an entry that has no extension, so the item shows on every folder and room and its callback receives their ids. Pair `fileExt` with `fileType`.
- In the portal's own image and video viewer the menu shows the items whose filters match the file on screen — the same filters as in the list, group items excluded; a submenu's children appear there flat, without their parent, and a click closes the viewer before the callback runs. A plugin's own viewer has no menu, and the PDF viewer shows none of the items.
- **`roomType` is checked only on a room** — files and folders pass it untested, so on its own it leaves the item on every file and folder and narrows nothing but the rooms. For a room-only item pair it with `fileType: [FilesType.room]`.
- `itemId` pins an item to particular files, folders, rooms, people or groups by id — the one filter that names entities rather than kinds. Ids are compared as text, so `123` and `"123"` pick the same entry.
- `withActiveItem` marks the clicked rows busy until the callback settles; a callback that throws leaves them marked until a reload — one more reason to catch.
- Submenus: keep `items` one level deep — the SDK types leave `items` off a child. A child that carries them anyway (plain JS, a cast) is handled inconsistently: the portal keeps the children of the first such child and drops the others', which then render as entries that do nothing.
- `isGroupAction: true` shows the item only in the **multi-selection** menu, and only when every selected entity passes the filters. Supporting both modes = **two items**, one plain and one group. This is the portal's surface for bulk actions. A handler declared outside the item takes `GroupItem[]`, exported by the SDK since 3.1: a union written by hand stops compiling once `itemType` gets new values, as it did in 3.1.
- `placement` is **dropped for `isGroupAction`** — the bulk-selection menu rebuilds the entry from `key`/`label`/`icon` and `onGroupClick` only, so a group item always lands in the default group.
- A click that needs UI returns `showModal` with a `dialogBodyComponent` — which gets **no current file**; pass the id yourself ([hooks.md](../react/hooks.md#what-usecurrentfile-returns-where)).

**A bulk action is flat, not a submenu.** `isGroupAction` is dispatched through `onGroupClick` and nothing else, while a parent carrying `items` has no click of its own — so the two do not combine: give the user two group items ("Archive here", "Archive to…") rather than one parent with children. The validator refuses `isGroupAction` without `onGroupClick`, which is what a submenu parent looks like.

**A mixed selection is one `itemSecurity` list against three different maps.** The group menu offers your item only when *every* selected row already passed the filters, and each row was filtered against its own security map — a file's has `Edit`, `Convert`, `Lock`, `FillForms`; a folder's and a room's have `Create`, `EditRoom`, `Pin`, `MoveTo`. A key that only one kind of entity carries is therefore missing on the others, they fail, and the item vanishes from any selection that mixes them — with nothing to see, since the filter's job is to hide. The keys present in all three maps: `Read`, `Rename`, `Move`, `Copy`, `Duplicate`, `Delete`, `Download`, `CopyLink`, `Embed`, `CreateRoomFrom`. Anything outside that set only makes sense for an item already narrowed to one kind with `fileType`.

## People and groups in Contacts

On portal 4.1 `contactTypes` (`ContactType.member`, `guest`, `group`) puts the item into the menus of Contacts: a row of Members, Guests, Groups or of an opened group, the ⋮ of the info panel and the ⋮ beside the name of an opened group. A `member` is everyone but a guest: the owner, admins, users.

- **Each list answers for its own place**: `fileType` for files, folders and rooms, `contactTypes` for Contacts. With `contactTypes` alone the item is in Contacts only; without `contactTypes` it is never there.
- **An item that is only for Contacts also sets `fileType: []`.** A portal before 4.1 does not read `contactTypes`, so without `fileType` it shows the item for every file, folder and room, and the click gets their id.
- Only `usersTypes`, `devices` and `itemId` narrow the item further. It shows for everyone of its type: the signed-in user, disabled accounts and people who have not accepted the invitation too.
- **Contacts are open to the owner, full admins and room admins.** Users and guests never see them, so what they need goes elsewhere: a page of the plugin, a room's menu.
- The click gets the id of the person or the group, a GUID typed `number | string` as for files, and nothing else, and a dialog it opens has no current contact. Hand the id over and read the rest through the API: `GET /people/{id}`, `GET /group/{id}`.
- `isGroupAction` works as it does for files, for several selected people or groups. In `onGroupClick` the `itemType` of each is `"member"`, `"guest"` or `"group"`.
- There is no **More options** in Contacts: an item without `placement` goes to the end of the first block of the menu, as with `topLast`, and a group action after **Info**. `withActiveItem` does nothing.
- **A submenu child without `contactTypes` takes its parent's**, unless it lists types in its own `fileType`: then it stays with files. A child is only where its parent is, so a child for Contacts needs a parent whose `contactTypes` cover it.

```ts
const forMembers = () => ({ label: t("call"), icon: "icon-16.svg", fileType: [], contactTypes: [ContactType.member] });

const callOne = (): IContextMenuItem => ({ ...forMembers(), key: "my-plugin-call", onItemClick: (id) => call([id]) });
const callSeveral = (): IContextMenuItem => ({
  ...forMembers(), key: "my-plugin-call-several", isGroupAction: true,
  onGroupClick: (people) => call(people.map(({ id }) => id)),
});
```
