# Receiver SDKs and local replay

These packages consume outbound portal deliveries. Use the separate REST client to manage subscriptions. The matching SDK checkouts keep their receiver, fixtures and samples in `webhooks/`. The local TypeScript and Python package manifests specify 1.0.0 and the C# project specifies 4.1.0. Verify the installed package's version and exports before selecting a router.

| Language | Package and entry point |
|---|---|
| [TypeScript](https://github.com/ONLYOFFICE/docspace-api-sdk-typescript) | `@onlyoffice/docspace-webhooks-sdk` (the 1.0.0 package declares Node 22+). Register `router.on("file.created", handler)` on `new WebhookRouter({ secret })`. Pass the original Buffer and signature to `await router.handle(raw, signature)` and return `result.statusCode`. For manual dispatch call `verifySignature(raw, secret, signature)` before `parseWebhook(raw)`. |
| [Python](https://github.com/ONLYOFFICE/docspace-api-sdk-python) | `docspace-webhooks-sdk`. Import `WebhookRouter` from `docspace_webhooks_sdk.router`, construct with `secret`, register the handler and return `router.handle(raw, signature).status_code`. |
| [C#](https://github.com/ONLYOFFICE/docspace-api-sdk-csharp) | `DocSpace.Webhooks.SDK`. Construct `new WebhookRouter(secret)`, register `OnFileCreated` or `On<FileDelivery>`, and use `HandleAsync` on the original byte array. |

Scope the router to its subscription. The samples' in-memory stores suit local replay. In a multi-instance service the handler must arrange durable, atomic duplicate handling. Pass the signed body to the router even if the request supplies an event-ID header.

For a reproducible test, read `webhooks/fixtures/file.created.json` **as bytes**, its `.sig` companion and the test `SECRET` in the same fixture directory. Replay once, replay concurrently, modify one body byte with the original signature, and try a missing signature. Assert one durable effect for all valid copies and zero new effects for either invalid request. The repository sample programs show the invocation for their exact package version.
