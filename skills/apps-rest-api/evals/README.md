# Behaviour checks

Run each prompt in `evals.json` in two fresh, isolated directories with the same model, tools and fixtures. In the with-skill arm set `SKILL` to the absolute skill directory for commands such as `node "$SKILL/scripts/find-operation.mjs" "create room"`. Load apps-rest-api in one arm and provide just the docs hint in the other. Keep graders outside the execution context. For each expectation record pass/fail and the observed call or output. Compare the two arms and retain the evidence for any change.

Run `node tools/run-triggers.mjs --skill apps-rest-api` from the plugin root for positive and negative selection cases. The root plugin eval suite also grades rest-create-room-invite. Use synthetic credentials and fixtures for local runs.

## Local forward test, 2026-12-08

In two fresh sessions with identical access to the local SDK/spec, both arms diagnosed the quoted native storage ID and preserved provider IDs. Both produced a paged room listing and separate sharing call with recovery via the saved room ID. The with-skill answer left the listing at its default active section. The reference now calls out section selection and the TypeScript example includes archived rooms. A separate blind selection check using only the installed descriptions routed all eight mixed requests to their expected skills. These observations cover one run per arm.
