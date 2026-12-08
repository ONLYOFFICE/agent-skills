import assert from "node:assert/strict";
import { parseIndex, parseTable, parsePage, candidates, searchIndex } from "./find-operation.mjs";
import { probe, portalOrigin } from "./probe-api.mjs";

const page = "https://api.onlyoffice.com/docspace/api-backend/usage-api/rooms/create-room.md";
const base = new URL(".", page).href;
const index = [
  "- [Create a room](" + page + "): POST /api/2.0/files/rooms",
  "- [Get rooms](" + base + "get-rooms-folder.md): GET /api/2.0/files/rooms",
  "- [Foreign](https://portal.example.com/no.md)",
  "- [Model](../usage-api/models/room-type.md)",
].join("\n");
assert.equal(parseIndex(index).length, 2);
for (const query of ["createRoom", "create room", "POST /api/2.0/files/rooms"]) {
  assert.equal(candidates(parseIndex(index), query)[0].url, page);
}
assert.deepEqual(candidates(parseIndex(index), "missing"), []);
const table = "| [**createRoom**](create-room.md) | **POST** /api/2.0/files/rooms | Create a room |";
assert.equal(candidates(parseTable(table, base + "rooms.md"), "POST /api/2.0/files/rooms")[0].url, page);
// Production publishes the tag page one level higher and rewrites table links to absolute URLs.
for (const sectionPage of [base.replace("/rooms/", "/rooms.md"), base + "rooms.md"]) {
  const sectionIndex = "- [Rooms](" + sectionPage + ")\\n- [Create a room](" + page + ")";
  const sectionTable = table.replace("](create-room.md)", "](" + page + ")");
  const read = async url => {
    if (url.endsWith("/llms.txt")) return sectionIndex;
    assert.equal(url, sectionPage);
    return sectionTable;
  };
  const hits = await searchIndex("POST /api/2.0/files/rooms", read);
  assert.deepEqual(hits.map(hit => hit.url), [page], "route lookup via " + sectionPage);
}
const markdown = [
  "# createRoom", "", "`POST /api/2.0/files/rooms`",
  "```typescript", "const api = new RoomsApi(config);", "await api.createRoom({});", "```",
  "```python", "api = RoomsApi(client)", "api.create_room()", "```",
  "```csharp", "var api = new RoomsApi(config);", "await api.CreateRoomAsync();", "```"
].join("\n");
assert.deepEqual(parsePage(markdown), { id: "createRoom", method: "POST", path: "/api/2.0/files/rooms",
  sdk: { typescript: "RoomsApi.createRoom", python: "RoomsApi.create_room", csharp: "RoomsApi.CreateRoomAsync" } });
const shortPage = "# getRoomAiFolder\n\n`GET /api/2.0/files/rooms/{id}/aifolder`";
const noTabs = parsePage(shortPage, base + "get-room-ai-folder.md");
assert.equal(noTabs.sdk.python, "RoomsApi.get_room_ai_folder (pinned SDK naming)");
const differentOwners = parsePage("# getProfiles\n\n`GET /api/2.0/people`",
  base.replace("/rooms/", "/people/profiles/") + "get-profiles.md");
assert.match(differentOwners.sdk.typescript, /^PeopleProfilesApi\./);
assert.match(differentOwners.sdk.python, /^ProfilesApi\./);
assert.equal(parsePage("# RoomType"), null);
assert.throws(() => portalOrigin("https://portal.example.com/?auth=abc"));
const origin = portalOrigin("http://localhost:3333");
let reads = 0;
const rows = await probe(origin, async (url, opts) => {
  reads++;
  assert.equal(new URL(url).origin, origin);
  assert.deepEqual([opts.method, opts.redirect, opts.credentials, opts.body], ["GET", "manual", "omit", undefined]);
  assert.deepEqual(Object.keys(opts.headers), ["Accept"]);
  if (url.endsWith("/build")) return Response.json({ response: { docSpace: "test" } });
  if (url.endsWith("/capabilities")) return Response.json({ response: { oauthEnabled: false, ldapDomain: "test" } });
  if (url.includes("well-known")) return Response.json({ token_endpoint: "/token" });
  return new Response(null, { status: 401 });
});
assert.equal(reads, 4);
assert.equal(rows[0].docSpace, "test");
assert.deepEqual(rows[1].capabilities, { oauthEnabled: false });
assert.equal(rows[3].status, 401);
assert.equal(rows[2].oauthDiscovery, true);
console.log("OK: operation lookup, SDK bindings and credential-free discovery (offline)");
