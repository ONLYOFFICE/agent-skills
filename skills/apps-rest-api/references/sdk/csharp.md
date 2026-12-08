# C#

Install `dotnet add package DocSpace.API.SDK` in the server project. The area is part of the namespace. Provide the origin and the raw bearer value in `Configuration`.

```cs
using DocSpace.API.SDK.Api.Rooms;
using DocSpace.API.SDK.Client;

var config = new Configuration {
    BasePath = Environment.GetEnvironmentVariable("DOCSPACE_PORTAL")
        ?? throw new InvalidOperationException("Set DOCSPACE_PORTAL"),
    AccessToken = Environment.GetEnvironmentVariable("DOCSPACE_TOKEN")
        ?? throw new InvalidOperationException("Set DOCSPACE_TOKEN")
};
var rooms = new RoomsApi(config);
var page = await rooms.GetRoomsFolderAsync(count: 100, startIndex: 0);
foreach (var room in page.Response.Folders)
    Console.WriteLine(room.Title);
```

This reads one page. For all rooms apply [paging](../conventions.md#paging-and-sort-order). With dependency injection use `new RoomsApi(httpClient, config)` with the application's managed portal client. Pass the request cancellation token to async calls. Inspect the installed assembly or `src/DocSpace.API.SDK/Api/<Area>` and `Model`. A `WithHttpInfo` variant exposes HTTP status and headers. [SDK source](https://github.com/ONLYOFFICE/docspace-api-sdk-csharp)
