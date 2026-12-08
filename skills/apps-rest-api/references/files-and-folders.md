# Files and folders

| Task | Operation and result |
|---|---|
| List a folder | `GET /api/2.0/files/{folderId}` returns a content object with separate files and folders. `GET /api/2.0/files/folder/{folderId}` returns its metadata. [List](https://api.onlyoffice.com/docspace/api-backend/usage-api/files/folders/get-folder-by-folder-id.md) |
| Create a child folder | `POST /api/2.0/files/folder/{folderId}` with `{"title":"Invoices"}`. Save the returned child's ID. [Create folder](https://api.onlyoffice.com/docspace/api-backend/usage-api/files/folders/create-folder.md) |
| Upload a small file | `POST /api/2.0/files/{folderId}/upload` with a multipart `File` part. Let the client set the multipart boundary. [Upload](https://api.onlyoffice.com/docspace/api-backend/usage-api/files/folders/upload-file.md) |
| Read or replace contents | Metadata exposes `viewUrl`. Fetch the bytes separately. Use the browser's default same-origin credential policy. A signed CDN URL carries its own credentials, so keep the portal bearer header off that request. For an existing file use multipart `PUT /api/2.0/files/{id}/update`. |
| Copy or move a batch | `PUT /api/2.0/files/fileops/copy` or `/move` with `fileIds`, `folderIds` and `destFolderId`. Keep their [wire types](conventions.md#identifiers) and [track each job](long-running.md). |

## Session uploads

1. Read `chunkUploadSize` in bytes from [file settings](https://api.onlyoffice.com/docspace/api-backend/usage-api/files/settings/get-files-settings.md). Open `POST /api/2.0/files/{folderId}/session` with `fileName` and the exact `fileSize`. Keep `response.id` from the HTTP JSON wrapper. The session expires after 12 hours without an accepted part. [Create a session](https://api.onlyoffice.com/docspace/api-backend/usage-api/files/operations/create-upload-session-in-folder.md)
2. For `fileSize < chunkUploadSize`, send the entire file as the multipart `File` field in `POST …/session/{sessionId}`. HTTP 201 and `response.uploaded` confirm completion, and `response.file` contains the stored file. [Single request](https://api.onlyoffice.com/docspace/api-backend/usage-api/files/operations/upload-session.md)
3. For `fileSize >= chunkUploadSize`, split the file into parts of at most `chunkUploadSize` bytes. Send each as multipart `File` to `POST …/session/{sessionId}/upload?chunkNumber=N` with consecutive numbers starting at 1. Retry a failed part with the same number and bytes. Omitting the number makes a repeat append another part. [Numbered chunks](https://api.onlyoffice.com/docspace/api-backend/usage-api/files/operations/upload-async-session.md)
4. Once all parts are acknowledged, call `PUT …/session/{sessionId}/finalize`. Expect HTTP 201 with `response.uploaded` and `response.file`. HTTP 400 can indicate missing parts. [Finalize](https://api.onlyoffice.com/docspace/api-backend/usage-api/files/operations/finalize-session.md)

TypeScript exposes these calls on `OperationsApi` as `createUploadSessionInFolder`, `uploadSession`, `uploadAsyncSession` and `finalizeSession`. The HTTP wrapper is in Axios `data`. In a portal plugin, `usePluginAPI()` already unwraps it.

For an older portal, use the [deprecated session operation](https://api.onlyoffice.com/docspace/api-backend/usage-api/files/operations/create-upload-session.md) only after confirming the new route is unavailable. A 404 can also mean the destination folder is missing. The legacy `POST …/{folderId}/upload/create_session` returns `response.data.location` for that older upload protocol.
