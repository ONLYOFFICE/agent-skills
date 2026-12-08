# Authentication

| Caller | Choose | How the request is authenticated |
|---|---|---|
| A service acting with its owner's portal access | Scoped API key | Provision with `POST /api/2.0/keys` using an authorized account. Set `Authorization: Bearer sk-…`. Rights are bounded by the owner and key permissions. [Keys](https://api.onlyoffice.com/docspace/api-backend/get-started/authentication/api-keys.md) |
| A user signing in directly | Personal access token | POST `userName` and `password` to `/api/2.0/authentication` over TLS. Use `response.token` as a bearer token until `expires`. If a second factor is required, complete the challenge using the documented code operation before using the token. [PAT](https://api.onlyoffice.com/docspace/api-backend/get-started/authentication/personal-access-tokens.md) · [Code operation](https://api.onlyoffice.com/docspace/api-backend/usage-api/authentication/authenticate-me-from-body-with-code.md) |
| An application acting for multiple users | OAuth authorization code | Discover the portal's authorization and token endpoints. Bind state to the sign-in, use the registered redirect URI, exchange the code, and request only needed scopes from `GET /api/2.0/oauth2/scopes`. The gateway also serves the same catalogue at `/api/2.0/scopes`. Keep a confidential client's secret on its server. [Authorization flow](https://api.onlyoffice.com/docspace/api-backend/get-started/authentication/oauth2/authorization-flow.md) · [OpenID Connect](https://api.onlyoffice.com/docspace/api-backend/get-started/authentication/openid-connect.md) |
| A caller explicitly using username/password for an operation supporting Basic | Basic over HTTPS | Send `Authorization: Basic <base64(username:password)>`. [Basic](https://api.onlyoffice.com/docspace/api-backend/get-started/authentication/basic-authentication.md) |
| A signed-in browser on the portal | Existing session | The browser sends the `asc_auth_key` cookie subject to origin and cookie policy. For a standalone backend use its own authorized credential. [Schemes](https://api.onlyoffice.com/docspace/api-backend/get-started/authentication.md) |

The OpenAPI scheme `ApiKeyBearer` and some generated clients name a header `ApiKeyBearer`. The portal handler (`common/ASC.Api.Core/Auth/ApiKeyBearerAuthHandler.cs`) reads `Authorization`. Use the generated client's bearer setting with the raw key. Configure a single scheme to avoid competing headers.

For a live check, run this from a trusted backend shell. Record the status and user ID only. Never log the auth header, password, cookies or token response.

```sh
curl --fail-with-body --silent --show-error \
  -H "Authorization: Bearer $DOCSPACE_TOKEN" "$DOCSPACE_PORTAL/api/2.0/people/@self"
```

A 401 calls for checking origin, expiry, auth scheme and any outstanding challenge. For 403 check the operation's role, scopes, target permissions and the JSON type of its ID.
