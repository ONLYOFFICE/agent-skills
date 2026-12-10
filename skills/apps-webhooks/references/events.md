# Event contracts

Route on `event.trigger` inside the verified body. `payload` is an event-specific snapshot and `webhook` identifies the subscription. Some default-valued fields are omitted. Preserve numeric and opaque string entry IDs. A callback can arrive after a later event for the same object. When current state matters, reload the resource under the application's own authorization.

The [published trigger catalogue](https://api.onlyoffice.com/docspace/api-backend/usage-api/settings/webhooks/get-webhook-triggers.md) describes the events available to a caller. For the per-event payload and sample body, open the file in the third column under `static/docspace/api-backend/webhooks/` in a specification checkout containing the webhook contract. The production REST index currently omits these individual event pages.

| Triggers | Delivery / payload | File in the spec checkout |
|---|---|---|
| `user.created`, `.invited`, `.updated`, `.deleted` | UserDelivery / UserPayload | `user/user-invited.md` |
| `group.created`, `.updated`, `.deleted` | GroupDelivery / GroupPayload | `group/group-created.md` |
| `file.created`, `.uploaded`, `.updated`, `.trashed`, `.deleted`, `.restored`, `.copied`, `.moved`, `.downloaded` | FileDelivery / FilePayload | `file/file-created.md` |
| `folder.created`, `.updated`, `.trashed`, `.deleted`, `.restored`, `.copied`, `.moved`, `.downloaded` | FolderDelivery / FolderPayload | `folder/folder-moved.md` |
| `room.created`, `.updated`, `.archived`, `.deleted`, `.restored`, `.copied` | RoomDelivery / RoomPayload | `room/room-archived.md` |
| `agent.created`, `.updated`, `.deleted` | RoomDelivery / RoomPayload | `agent/agent-created.md` |
| `form.submit` | FormSubmitDelivery / FormSubmitPayload | `form/form-submit.md` |
| `form.filled.out`, `form.stopped` | FileDelivery / FilePayload | `form/form-filled-out.md` |

A form filled through the REST call `POST /api/2.0/docs/fillForm` raises the same events as the editor: `file.updated` for a save without submission and before a role's submission that does not complete the form, `form.submit` for a submission, and `form.filled.out` when the last role of a virtual data room submits. A receiver needs no separate branch for it.

For precise causes, permitted roles and example bodies, use the event page or `x-docspace-trigger-payloads` in the webhook spec. Handle unfamiliar triggers explicitly in a catch-all handler when subscribed to all events.
