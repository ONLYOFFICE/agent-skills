# Verify and acknowledge a delivery

The sender computes HMAC-SHA256 with the UTF-8 bytes of the subscription secret and the original HTTP body. The signature header contains `sha256=` and 64 hex digits. Use a constant-time comparison. Parse JSON only after verification. Bind the secret to the configured endpoint or subscription. `x-docspace-event-id` and `x-docspace-event-timestamp` are unsigned copies. Use the signed `event.id` and `event.createOn` after verification.

**Express.** Register the raw route before any global JSON middleware. The SDK helper checks header format and digest. Pass the application's transactional inbox adapter to this factory and mount the returned Express app. Configure a stable `DOCSPACE_SUBSCRIPTION_KEY` for this portal and subscription on every replica.

```ts
import express from "express";
import { parseWebhook, verifySignature } from "@onlyoffice/docspace-webhooks-sdk";

type Inbox = {
  accept(subscription: string, eventId: number, raw: Buffer): Promise<void>;
};

// Answer well before the portal's 30-second timeout. A write that finishes after the deadline
// is harmless: the retry finds the same unique key and is acknowledged.
const ACCEPT_DEADLINE_MS = 10_000;
const withinDeadline = (work: Promise<void>) =>
  Promise.race([
    work.then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), ACCEPT_DEADLINE_MS).unref()),
  ]);

export function createDocSpaceReceiver(inbox: Inbox) {
  const secret = process.env.DOCSPACE_WEBHOOK_SECRET;
  if (!secret) throw new Error("Set DOCSPACE_WEBHOOK_SECRET");
  const subscriptionKey = process.env.DOCSPACE_SUBSCRIPTION_KEY;
  if (!subscriptionKey) throw new Error("Set DOCSPACE_SUBSCRIPTION_KEY");
  const app = express();
  app.head("/hooks/docspace", (_req, res) => res.sendStatus(204));
  app.post("/hooks/docspace", express.raw({ type: "application/json", inflate: false }), async (req, res, next) => {
    try {
      if (!Buffer.isBuffer(req.body) ||
          !verifySignature(req.body, secret, req.get("x-docspace-signature-256"))) {
        return res.sendStatus(401);
      }
      let delivery;
      try { delivery = parseWebhook(req.body); }
      catch { return res.sendStatus(400); }
      if (delivery?.event?.id == null) return res.sendStatus(400);
      if (!(await withinDeadline(inbox.accept(subscriptionKey, delivery.event.id, req.body)))) {
        return res.sendStatus(503);
      }
      return res.sendStatus(204);
    } catch (error) { next(error); }
  });
  return app;
}
```

**Flask.** Use the raw bytes, then pass the signed event to the same durable inbox. Load `secret` once from required server configuration. Give the inbox write a timeout well under 30 seconds (the database statement or connection timeout) and answer 503 when it fails.

```py
from docspace_webhooks_sdk.router import verify_signature
raw = request.get_data(cache=True)
if not verify_signature(raw, secret, request.headers.get("x-docspace-signature-256")):
    abort(401)
delivery = request.get_json()
if not isinstance(delivery, dict) or not isinstance(delivery.get("event"), dict) or delivery["event"].get("id") is None:
    abort(400)
inbox.accept(subscription_key, delivery["event"]["id"], raw)
return "", 204
```

**ASP.NET Core.** With a secret-configured `WebhookRouter` whose handler durably enqueues the delivery, read the stream before model binding. Give the handler's inbox write a deadline well under 30 seconds and return 503 when it passes.

```cs
app.MapPost("/hooks/docspace", async (HttpRequest request, CancellationToken ct) => {
    using var raw = new MemoryStream();
    await request.Body.CopyToAsync(raw, ct);
    var result = await router.HandleAsync(raw.ToArray(),
        request.Headers["x-docspace-signature-256"].ToString(), null);
    return Results.StatusCode(result.StatusCode);
});
```

Enforce a unique key on (portal/subscription, signed event ID) in a durable inbox. Atomically insert the pending work or acknowledge an existing record. A worker retries pending records and uses the same idempotency key at the downstream service, or commits the effect and completion together. Two simultaneous requests can both pass a separate “seen?” check. A failed enqueue returns a retryable failure, never an acknowledgement.

The default request timeout is 30 seconds, so bound the inbox write by a shorter deadline and answer 503 when it passes. A non-2xx, timeout or transport failure triggers retries after 1 min, 5 min, 30 min, 2 h, 5 h and 10 h, with jitter. Installations can override the schedule. Manual redelivery may happen much later under the same signed ID. Keep deduplication records for the replay window your application supports. See `WebhookDelivery.cs` in `common/ASC.Webhooks.Core` and the [webhook contract](https://github.com/ONLYOFFICE/docspace-api-spec).
