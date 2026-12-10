---
name: apps-webhooks
description: Configure and receive ONLYOFFICE Apps (DocSpace) webhook deliveries when a portal file, room, form, user or group changes. Use for subscriptions, trigger filters, signed HTTP callbacks, duplicate deliveries, replay and receiver SDKs. For outbound calls to the portal use apps-rest-api. Editor save callbacks and in-frame or plugin events use their respective SDKs.
license: Apache-2.0
metadata:
  author: ONLYOFFICE
  sdk-version: "1.0.0"
---

# Receive DocSpace webhooks

Identify the portal version, subscription owner, relevant trigger and receiver stack. There are two contracts. The settings REST API manages subscriptions on the portal. The webhook contract describes the POST the portal sends to the receiver. Its `info.version` is independent of the portal and receiver package versions.

| Task | Reference |
|---|---|
| Configure the endpoint, select triggers, diagnose missing deliveries or replay a log entry | [Subscription setup](references/setup.md) |
| Determine which operation raises an event and which payload it carries | [Event families](references/events.md) |
| Verify the raw request, handle a duplicate and acknowledge it | [Verification and delivery](references/verification.md) |
| Choose a router or exercise it with a signed fixture | [Webhook SDKs](references/sdk.md) |

Use the installed webhook package for method signatures. For delivery semantics and retry defaults consult `webhooks/docspace-webhooks.yaml` in the matching [spec checkout](https://github.com/ONLYOFFICE/docspace-api-spec), then the individual event's Markdown page. For subscription operations use the [REST settings reference](https://api.onlyoffice.com/docspace/api-backend/usage-api/settings/webhooks/create-webhook.md).

- Handle the portal's HEAD setup check and its signed POST delivery separately. Check the subscription owner's access when an expected event is missing.
- Verify `x-docspace-signature-256` over the exact request bytes with the subscription secret before dispatch. `event.id` inside the verified body is the authoritative deduplication key. The event-ID header is only a copy.
- Persist an inbox record under a unique subscription-and-event key and acknowledge the durable write with 2xx. Process slow work outside the request. The default response timeout is 30 seconds: bound the inbox write by a shorter deadline and answer 503 when it passes. A retry or a simultaneous delivery must not duplicate the business effect.
- Replay a genuine signed fixture, a duplicate and an altered body locally. Record the observed status and effect count. Use a configured test portal only when the task includes a live delivery.
