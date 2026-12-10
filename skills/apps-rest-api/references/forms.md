# Filling PDF forms

From DocSpace 4.1.0 a caller fills a PDF form with field values through two Docs operations. They are not on the published reference yet, so `find-operation.mjs` does not return them. Check that the portal answers `GET /api/2.0/docs/formFields/{fileId}` before relying on them. A 404 for an existing PDF means a portal older than 4.1.0, where no REST call fills a form.

Never write a filled PDF through `PUT /api/2.0/files/file/{fileId}/saveediting`. The portal does not count it as a filling: the "Done" folder and the submissions stay empty. The write also raises the form's version, so every draft of it becomes obsolete.

## Flow

1. **Read the fields.** `GET /api/2.0/docs/formFields/{fileId}?mine=true` returns `fields`, `canFill` and `yourRoles`. With `mine=true` only the caller's fields come back. Fill only fields with `fillable: true`.
2. **Fill.** `POST /api/2.0/docs/fillForm` with `{ "fileId": 1234, "fields": { "<key>": "<value>" }, "submit": false }`. Only the keys in `fields` change. The answer is an operation record, not the form.
3. **Wait for the result.** Poll `GET /api/2.0/files/fileops` with the returned `id` until `finished` is true. Then `files` holds the filled form, or `error` gives the reason. See [long-running operations](long-running.md).

`submit: false` saves the values as a new version, and required fields may stay empty. `submit: true` submits the form as the editor's Submit button does, and the document service signs the completed PDF. Never repeat a submission that succeeded: it is not idempotent, and a second call submits the form again. When the result is unknown (the poll timed out), check `GET /api/2.0/files/file/{fileId}/submissions` before you resend.

## Values

The key is the field's `key` from step 1. Every value is a string:

| `type` | Value |
|---|---|
| 1 Text | The text as it should appear, within `maxLength` (counted in UTF-16 code units) |
| 2 Complex | One text per part, `parts` of them, joined by dots, no dot inside a part |
| 3 Check box | `"true"` or `"false"` |
| 4 Radio button, 5 Combo box, 6 Drop-down | One of the field's `options` |
| 7 Date | `yyyy-MM-dd`, or an ISO 8601 date and time. Without an offset it is read in the document service's time zone. `format` is only the display format |
| 0 Other, 8 Picture, 9 Signature | Not fillable |

An unknown key, a field of another role, a value that does not fit, or a value for a button or a read-only field fails the whole operation. A PDF from another editor has no roles. Its keys are the full field names.

`value` in step 1 is `null` for every field when the caller may not copy the file or the room puts a watermark on it. It is not a sign of an empty form.

## Where a form can be filled

| Place | Behaviour |
|---|---|
| "My documents" | The owner, or a user with the fill right, saves values. A submission returns 400. |
| Form filling room | Filling must be started and not stopped. The portal fills the caller's draft and creates it in "In progress" when there is none. Pass the form or the draft as `fileId`. A submission adds the completed form to the room and deletes the draft unless it is open in the editor. |
| Virtual data room with roles | Only the role whose turn it is fills, and only its own fields. The last role's submission completes the form. |

A form in the trash, in a private room or anywhere else returns 403. A form in third-party storage cannot be filled: its ID is a string, and `fileId` takes a number.

## Limits and errors

| Symptom | Cause |
|---|---|
| 400 from `fillForm` | `fields` empty, too long, over 1000 values or with a blank key; not a PDF; the form is already submitted or filled out; a submission in "My documents" |
| 403 from `fillForm` | No fill right; filling not started or stopped; another role's turn; the form is locked or open in the editor; the draft is obsolete or not the caller's; another fill or builder script of the caller is still running |
| `error` reports -3 after a submission | A form with roles needs document service 10.0.5 or later. A submission that completes the form also needs a signing key store in the document service. |
| The operation fails after a valid start | The form was moved, saved, renamed or opened in the editor meanwhile, or the turn of the roles changed |
| 429 from `formFields` | Another field listing of the caller, or of the same form, did not finish while the call waited (up to 3 minutes) |
| 502 from `formFields` | The document service failed or did not read the form within 2 minutes |
| 400 from `formFields` | Not a PDF, or the document service cannot open it |

Run one fill at a time per caller and read the fields once per form version.

## SDK

Use HTTP until the installed client exports these operations. Generated clients of 4.1.0 built before the operations were added do not have them. Search the installed package for `fillForm` and `getFormFields` before choosing.
