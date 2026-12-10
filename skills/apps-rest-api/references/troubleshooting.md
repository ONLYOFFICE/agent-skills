# Troubleshooting

| Symptom | Check | Correction |
|---|---|---|
| 404 on a familiar path | Portal vs Document Server vs Workspace, prefix duplicated in SDK base URL, portal version | Resolve the endpoint with [find-operation](finding-operations.md) and compare the installed contract. |
| 401 only in a browser | Cookie origin and cross-site policy, outstanding sign-in challenge, scope of supplied bearer token | Verify the caller via `people/@self`. Select an [auth flow](auth.md) appropriate to the caller. |
| 403 while copying into a writable folder | JSON type of `destFolderId`, actual destination, then its `security.Create` | Preserve the storage's [ID type](conventions.md#identifiers) and use the immediate destination. |
| 200 and an apparently empty room list | Transport wrapper and `response.folders`, filters, visibility of current identity | Read the concrete collection and advance through its [pages](conventions.md#paging-and-sort-order). |
| Upload fails at a size boundary, or the completed file contains a repeated part | Read `chunkUploadSize` on the target portal and check each part number | At or above that size use [numbered parts and finalize](files-and-folders.md#session-uploads). Retry a part with its original number. |
| Signed download fails in a browser | CDN URL received portal credentials | Fetch `viewUrl` without cross-origin credentials. |
| 429 or an apparent hang | `Retry-After`, parallelism and the particular policy | Delay the next eligible read, cap concurrency and reconcile an uncertain write before repeating it. |
| A filled form is missing from "Done", or its drafts became obsolete | Whether the PDF was written through `saveediting` | Fill through `docs/formFields` and `docs/fillForm` and poll the operation. See [Forms](forms.md). |
