# TypeScript

Install `@onlyoffice/docspace-api-sdk` in the backend project. Import from its public entry point. Set `basePath` to the origin and `accessToken` to the raw bearer value. `Configuration.apiKey` can emit the literal `ApiKeyBearer` header, while the portal reads `Authorization`. Use `accessToken` for an sk-key too.

```ts
import { Configuration, RoomsApi, SearchArea } from "@onlyoffice/docspace-api-sdk";

const portal = process.env.DOCSPACE_PORTAL;
const token = process.env.DOCSPACE_TOKEN;
if (!portal || !token) throw new Error("Set DOCSPACE_PORTAL and DOCSPACE_TOKEN");
const rooms = new RoomsApi(new Configuration({ basePath: portal, accessToken: token }));
let startIndex = 0;
for (;;) {
  const { data } = await rooms.getRoomsFolder({ searchArea: SearchArea.Any, count: 100, startIndex });
  const page = data.response;
  if (!page) throw new Error("Missing room listing");
  const rows = page.folders ?? [];
  for (const room of rows) console.log(room.title);
  startIndex += rows.length;
  const total = page.total ?? data.total;
  if (!rows.length || (total != null && startIndex >= total)) break;
}
```

Listing rows use the shared `FileEntryBaseDto` type, which omits the concrete entry ID in this release. Narrow a verified folder row (or validate its wire shape) before reading its ID.

The class API takes one named request object. For creation use `rooms.createRoom({ createRoomRequestDto: body })`. Axios returns the wrapper under `data`. To reuse an Axios instance, pass it as the third constructor argument (`new RoomsApi(config, portal, axiosInstance)`). Restrict that instance to trusted portal calls. Inspect `node_modules/@onlyoffice/docspace-api-sdk/dist/api/<area>` for request interfaces and `dist/models` for DTOs. [SDK source](https://github.com/ONLYOFFICE/docspace-api-sdk-typescript)
