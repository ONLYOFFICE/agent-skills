# Other generated clients

Use the installed version's request and response types. The operation page has examples for each language. Configure the portal origin and one bearer credential.

| Language and package | Where to find the call | Authentication |
|---|---|---|
| [Java](https://github.com/ONLYOFFICE/docspace-api-sdk-java), `com.onlyoffice:docspace-api-sdk` | `org.openapitools.client.api.<Area>` | Configure the `ApiClient` base path and its `HttpBearerAuth` named `Bearer` with `setBearerToken`. |
| [Kotlin](https://github.com/ONLYOFFICE/docspace-api-sdk-kotlin), `onlyoffice.docspace.api.sdk` package | `apis.<Area>` Retrofit service | `ApiClient(baseUrl=…, authName="Bearer", bearerToken=…)`, then `createService`. |
| [PHP](https://github.com/ONLYOFFICE/docspace-api-sdk-php), `onlyoffice/docspace-api-sdk` | `OpenAPI\Client\Api\<Area>` in `lib/Api` | Set host and `setAccessToken` on the client configuration. |
| [Go](https://github.com/ONLYOFFICE/docspace-api-sdk-go), `github.com/ONLYOFFICE/docspace-api-sdk-go/v4` | API services on `NewAPIClient` | Set the portal server URL in configuration and pass a context with `ContextAccessToken`. |
| [Ruby](https://github.com/ONLYOFFICE/docspace-api-sdk-ruby), `docspace-api-sdk` | `DocspaceApiSdk::<Area>`, under `lib/docspace-api-sdk/api` | Configure host/scheme and `access_token`. |
| [Swift](https://github.com/ONLYOFFICE/docspace-api-sdk-swift), SwiftPM product `OpenAPIClient` | `Sources/OpenAPIClient/APIs` | Supply `OpenAPIClientAPIConfiguration` with `basePath` and the bearer `Authorization` custom header. |
