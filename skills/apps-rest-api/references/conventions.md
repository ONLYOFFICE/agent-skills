# HTTP conventions

Use the trusted portal origin and the operation's exact path. Preserve the HTTP status first. For JSON responses inspect `statusCode` and `response`. The common response wrapper uses `status` as a success/error flag (0/1). A failure has `error.message` and may include diagnostic fields. File streams, redirects, upload sessions and empty responses have their own contracts. See `common/ASC.Api.Core/Middleware/ResponseWrapper.cs` and the [error model](https://api.onlyoffice.com/docspace/api-backend/usage-api/models/error-api-response.md).

## Paging and sort order

`ApiContext` in `common/ASC.Api.Core/Core/ApiContext.cs` defines default and maximum page size 100. Check each operation's parameters. For room listings, request `count=100&startIndex=0`. Read `response.folders` and `response.total`. For a mixed folder page, consume both `response.folders` and `response.files`. A wrapped list may instead supply an outer `total`. A wrapper count of 1 can describe the folder-content object. Advance by the number of entries consumed. Stop when the offset reaches total or an empty page arrives. If total is absent, continue until an empty page. Keep filters fixed through the scan. The default room listing covers the active section. Choose `searchArea` explicitly for a wider inventory (for example `Any` when including archived rooms), and query any specialized sections the integration needs. [Search areas](https://api.onlyoffice.com/docspace/api-backend/usage-api/models/search-area.md) Use IDs to reconcile changes during a live scan.

`getRoomsFolder` and several folder listings persist a valid `sortBy` and its direction as the caller's default. Leave sorting unspecified if a sync does not require it. Consult each endpoint for accepted filter names and serialization (e.g. `tags` on the rooms listing is JSON). [Rooms listing](https://api.onlyoffice.com/docspace/api-backend/usage-api/rooms/get-rooms-folder.md) · [Folder contents](https://api.onlyoffice.com/docspace/api-backend/usage-api/models/folder-content-dto.md)

## Identifiers

Keep the wire type with the value. DocSpace storage uses integer entry IDs. A third-party storage can supply opaque string IDs. Users and groups use GUIDs. In a URL both storage IDs look like text. In a JSON body the server uses the JSON type to select storage. Sending `"6358129"` as `destFolderId` for a local folder can produce a permission error. Preserve original IDs through state and form selections. When provenance was lost, resolve the entry in its original listing before issuing the write. A numeric-looking provider ID can still be a string.

A room is a folder. A file's `folderId` is its immediate parent and `rootFolderId` identifies the section root. Use the ID of the actual writable folder or room as the destination. For a plain metadata read use `GET /api/2.0/files/folder/{folderId}`. Reading room info can clear new-item badges. [Room info](https://api.onlyoffice.com/docspace/api-backend/usage-api/rooms/get-room-info.md)

## Time and limits

Keep offsets on round-trip timestamps. For an input, follow its schema (date, date-time or a URL-formatted date). [Date FAQ](https://api.onlyoffice.com/docspace/api-backend/more-information/faq.md)

The server defaults in `common/ASC.Common/Utils/RateLimiterSettings.cs` are 1,500 requests/minute, 50 concurrent GETs, 15 concurrent writes and 10,000 daily writes. `common/ASC.Api.Core/Core/BaseStartup.cs` selects policies and partitions. Deployment settings and sensitive endpoints can impose different limits. Use the returned `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` when present. On 429 respect `Retry-After` (seconds or HTTP date), or use bounded backoff with jitter if absent. For a write with an uncertain outcome, reconcile against a saved operation or resource ID before retrying.
