---
name: apps-rest-api
description: Build and debug standalone integrations with the ONLYOFFICE Apps (DocSpace) portal using HTTP or a generated API client. Use when a CRM provisions rooms and invites people, a job syncs portal files, a script pages through groups, a service fills PDF forms with data, an API call returns 401 or 403, or someone needs the SDK method for an endpoint. Portal plugin callbacks use apps-plugin-sdk, embedded frames use apps-embed-sdk, and incoming portal event deliveries use apps-webhooks.
license: Apache-2.0
metadata:
  author: ONLYOFFICE
  sdk-version: "4.1.0"
---

# DocSpace REST API

## Pinned facts

DocSpace REST API **4.1.0** uses `{portal}/api/2.0`. Give the generated client the portal origin because its operation paths include the API prefix. Package names are `@onlyoffice/docspace-api-sdk` (npm), `docspace-api-sdk` (PyPI), `DocSpace.API.SDK` (NuGet) and `com.onlyoffice:docspace-api-sdk` (Maven). Use the installed exports for class names. For example, TypeScript exports `AIApi` even when a generated README repeats the parent tag as `AIAIApi`.

## Choose the contract

Set `SKILL` once to the absolute path of this skill. In a checkout use `<repo>/skills/apps-rest-api`. In Claude Code use `SKILL="${CLAUDE_PLUGIN_ROOT}/skills/apps-rest-api"`. Run its helpers from the application working directory.

Identify the portal origin, caller, language, installed SDK version and whether the task needs live access. A code example can use environment variables and a local fixture. If a portal is supplied for discovery, `node "$SKILL/scripts/probe-api.mjs" <portal-origin>` checks its anonymous endpoints. A 401 still establishes that an endpoint answered.

Use the project's generated client for a maintained integration. For a shell task or a language without a suitable client, use HTTP.

1. For a callable signature, inspect the **installed package**. Check the exported API class, parameters, enum and response type.
2. For HTTP behaviour, open the operation's Markdown page and follow its linked request and response models. Search the [REST index](https://api.onlyoffice.com/docspace/api-backend/llms.txt) with `node "$SKILL/scripts/find-operation.mjs" "create room"`. It reports the verb, path, operationId and SDK calls found in the page examples.
3. For a missing or conflicting page, use the matching revision of `docspace-backend.yaml` and its `static` operation pages in the [specification repository](https://github.com/ONLYOFFICE/docspace-api-spec). Version skew can affect both endpoints and SDK exports. Record the version you verified.

## Find the relevant reference

| Task | Read |
|---|---|
| Choose credentials, sign in, handle a challenge | [Authentication](references/auth.md) |
| Decode a response, page a listing, choose an ID, handle 429 | [Conventions](references/conventions.md) |
| Resolve a method, path or DTO | [Finding operations](references/finding-operations.md) |
| List, upload, download, replace or move files | [Files and folders](references/files-and-folders.md) |
| Provision rooms, manage invitations or external links | [Rooms and sharing](references/rooms-and-sharing.md) |
| Find accounts, handle removed users or synchronize groups | [People and groups](references/people-and-groups.md) |
| Fill a PDF form with field values, or submit it | [Forms](references/forms.md) |
| Follow a copy, archive or backup to completion | [Long-running operations](references/long-running.md) |
| Bind a generated client | [TypeScript](references/sdk/typescript.md), [Python](references/sdk/python.md), [C#](references/sdk/csharp.md), [other SDKs](references/sdk/other-languages.md) |
| Explain an unexpected result | [Troubleshooting](references/troubleshooting.md) |

## Checks that change the implementation

- Look up each operation before coding. Create the room first and persist its returned ID, then set its access. A retry of room creation can create another room.
- Keep provider IDs as strings and portal storage IDs as numbers in JSON. Use the actual destination folder ID. A room is a folder and `rootFolderId` identifies a section.
- Read rooms from `response.folders`. Page by the number of entries consumed up to the listing's total. On endpoints that save `sortBy` as the account default, omit it unless the integration needs that change.
- Read `chunkUploadSize` from `GET /api/2.0/files/settings`. For a file at or above that size, open a folder upload session, send numbered chunks and finalize it. Track the ID of an asynchronous operation until its status reports success or error. Respect `Retry-After` on 429 and bound retries.
- Fill a form with `GET /api/2.0/docs/formFields/{fileId}`, then `POST /api/2.0/docs/fillForm` and poll its operation. Never fill it by writing the PDF through `saveediting`.
- Take secrets from the runtime environment or a secret store. For authorized live verification, call `GET /api/2.0/people/@self` with the selected credential and check HTTP status, `statusCode` and response shape. Report what actually ran, especially when only a fixture was available.
