# Rooms and sharing

Choose the room type before creation. For example, a collaboration room has `roomType: 2`, a public room `6`, and a virtual data room `8`. The type determines supported roles and links and cannot be changed after creation. [Room types](https://api.onlyoffice.com/docspace/api-backend/usage-api/models/room-type.md)

1. Call `POST /api/2.0/files/rooms` with e.g. `{"title":"Acme","roomType":2}` as a room or portal admin. Omit `share`. Save `response.id` against the external CRM record immediately. Titles need not be unique. [Create room](https://api.onlyoffice.com/docspace/api-backend/usage-api/rooms/create-room.md)
2. Call `PUT /api/2.0/files/rooms/{id}/share` as a room manager using the saved ID. Send `invitations` with a subject GUID (`id`) or external `email` and an `access` value allowed in this room. Set `notify` explicitly. Check `response.error` and verify the requested subject and access in `response.members`. The server may skip subjects it cannot see. If sharing fails, retry this stage with the original room ID. [Set room access](https://api.onlyoffice.com/docspace/api-backend/usage-api/rooms/set-room-security.md) · [Invitation fields](https://api.onlyoffice.com/docspace/api-backend/usage-api/models/room-invitation.md)
3. For a public URL use the room's supported link operation and requested access/expiry. A link can grant access to its holder. Keep it out of logs. [Primary external link](https://api.onlyoffice.com/docspace/api-backend/usage-api/rooms/get-rooms-primary-external-link.md)
4. Archiving uses `PUT /api/2.0/files/rooms/{id}/archive`. Choose the requested retention behaviour, then [poll to completion](long-running.md). [Archive](https://api.onlyoffice.com/docspace/api-backend/usage-api/rooms/archive-room.md)

For example, the following are the two request bodies for a collaboration room and read access for an existing test user. Send the second body only after recording the ID from the first response.

```json
{"title":"Acme","roomType":2}
```

```json
{"invitations":[{"id":"00000000-0000-4000-8000-000000000001","access":2}],"notify":false}
```

With TypeScript the calls are `rooms.createRoom({ createRoomRequestDto: body })` and `rooms.setRoomSecurity({ id: roomId, roomInvitationRequest: membership })`. Use the actual user's GUID. Set `notify: true` when an invitation email is requested. [Access levels](https://api.onlyoffice.com/docspace/api-backend/usage-api/models/file-share.md)
