# Behaviour checks

Run each prompt in `evals.json` in two fresh, isolated directories with the same model, tools and fixtures. Load apps-webhooks in one arm and provide just the docs hint in the other. Keep graders outside the execution context. For each expectation record pass/fail and the observed call or output. Compare the two arms and retain the evidence for any change.

Run `node tools/run-triggers.mjs --skill apps-webhooks` from the plugin root for positive and negative selection cases. The root plugin eval suite also grades webhook-verify-signature. Use synthetic credentials and fixtures for local runs.

## Local forward test, 2026-12-08

Both arms verified the raw bytes and used the signed event ID with a unique database key. The with-skill answer also handled the subscription HEAD check and exercised original, duplicate and modified fixture deliveries. The baseline omitted the HEAD route. These were handler-level and fixture checks, without a portal. A separate blind selection check using only the installed descriptions routed all eight mixed requests to their expected skills. These observations cover one run per arm.
