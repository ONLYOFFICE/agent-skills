# People and groups

Use `GET /api/2.0/people/@self` to check the calling identity. Search or page `GET /api/2.0/people` for visible accounts and retain their GUIDs. A portal invitation onboards a user, while a room invitation grants access to a particular room. For the latter use [room access](rooms-and-sharing.md). For portal invitations, use `POST /api/2.0/people/invite` and inspect the allowed user role and returned results. [Invite users](https://api.onlyoffice.com/docspace/api-backend/usage-api/people/profiles/invite-users.md)

`GET /api/2.0/group` lists directory groups. `POST /api/2.0/group` creates a group. Use the returned GUID in membership calls. Read the operation's add/remove/replace semantics before synchronizing an existing group's members. `/files/group` manages room groups, a different resource. [Create group](https://api.onlyoffice.com/docspace/api-backend/usage-api/group/add-group.md)

Historical entries can refer to `LostUser`, ID `4a515a15-d4d6-4b8e-828e-e0586f18f3a3`. Render the unknown user and keep the historical record. Exclude that sentinel from provisioning or invitations. [Removed users](https://api.onlyoffice.com/docspace/api-backend/get-started/how-it-works/removed-users.md)
