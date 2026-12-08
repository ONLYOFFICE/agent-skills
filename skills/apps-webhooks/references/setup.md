# Configure a subscription

In portal settings open the developer tools' Webhooks page, or use the following endpoints below `/api/2.0` with an authorized account. Users see their own subscriptions. Portal admins can inspect all subscriptions. Trigger eligibility and access to the target entity are evaluated for the subscription owner. [Overview](https://api.onlyoffice.com/docspace/api-backend/get-started/how-it-works/webhooks.md)

| Step | Operation |
|---|---|
| Discover events available to the caller | `GET /settings/webhook/triggers`. Combine the chosen numeric trigger flags from this portal. Zero subscribes to all eligible events. [Trigger list](https://api.onlyoffice.com/docspace/api-backend/usage-api/settings/webhooks/get-webhook-triggers.md) |
| Register | `POST /settings/webhook` with `name`, `uri`, `secretKey`, `enabled`, `ssl` and `triggers`. The optional `targetId` narrows delivery. Use a reachable HTTPS URI, valid certificate and `ssl: true`. The portal validates the target with HEAD and expects success at that address. Serve HEAD without requiring a delivery signature. Load the same strong secret on the receiving endpoint. [Create](https://api.onlyoffice.com/docspace/api-backend/usage-api/settings/webhooks/create-webhook.md) |
| Inspect or change | `GET /settings/webhook` lists visible subscriptions. `PUT /settings/webhook` updates the config and `PUT /settings/webhook/enable` changes its enabled state. An empty update secret preserves the stored secret. [Update](https://api.onlyoffice.com/docspace/api-backend/usage-api/settings/webhooks/update-webhook.md) |
| Trace or replay | `GET /settings/webhook/log` records attempts. A manual retry uses the **delivery log record ID** in `PUT /settings/webhook/{id}/retry`. Check the receiver's duplicate handling first. [Retry](https://api.onlyoffice.com/docspace/api-backend/usage-api/settings/webhooks/retry-webhook.md) |

For a missing delivery check that the subscription was enabled at the time, the event is eligible for the owner, the target filter matches and the action actually raises that event. A disabled subscription drops events during that period.
