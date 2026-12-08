# From a task to a method

Use the absolute `SKILL` directory from [setup](../SKILL.md#choose-the-contract).

```sh
node "$SKILL/scripts/find-operation.mjs" "create room"
node "$SKILL/scripts/find-operation.mjs" "PUT /api/2.0/files/rooms/{id}/share"
node "$SKILL/scripts/find-operation.mjs" --spec-dir /path/to/docspace-api-spec "getRoomsFolder"
```

Search terms are matched across the title, slug, method and path in the [section index](https://api.onlyoffice.com/docspace/api-backend/llms.txt). For a route query, the finder reads linked tag tables if the index omits routes. The published tag page can be `usage-api/rooms.md` with absolute operation links. The spec checkout uses `usage-api/rooms/rooms.md` with relative links and ships a method/path index at `static/llms.txt`. Use `--spec-dir` for offline lookup or a matching older release. Open the linked Markdown operation. Take the operationId from its heading and verb/path from its declaration. When the page lacks SDK examples, the finder labels bindings derived from the pinned SDK class map. Verify these against the installed version. In the example tabs find the exact API import and call, then inspect that class in the installed package before coding.

A tag can contain several generated classes. `getRoomsFolder` is on `RoomsApi`, while `getFolderInfo` is on `FoldersApi`. A file such as `docs/FilesFoldersApi.md` may have a parent-tag prefix absent from the exported symbol. The reference models linked in Parameters and Return type determine where to put the ID, query or nested request body. The specification's `static/docspace/api-backend/usage-api` directory contains the generated operation pages published by the docs site's `rebuild-docspace-api-backend.yaml` workflow.
