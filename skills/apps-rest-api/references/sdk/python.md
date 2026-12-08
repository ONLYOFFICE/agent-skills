# Python

Install with `python -m pip install docspace-api-sdk`. Imports use underscores. Use keyword arguments and a context manager for the connection pool.

```py
import os
from docspace_api_sdk import ApiClient, Configuration
from docspace_api_sdk.api.rooms.rooms_api import RoomsApi

config = Configuration(host=os.environ["DOCSPACE_PORTAL"],
                       access_token=os.environ["DOCSPACE_TOKEN"])
with ApiClient(config) as client:
    page = RoomsApi(client).get_rooms_folder(count=100, start_index=0)
    for room in page.response.folders or []:
        print(room.title)
```

This reads the first page. For a complete scan follow [paging](../conventions.md#paging-and-sort-order). The returned model already represents the HTTP wrapper. Look under `docspace_api_sdk/api/<area>/*_api.py` for validated argument names and `models/` for Pydantic DTOs. A `*_with_http_info` variant exposes transport metadata when provided. Catch `ApiException` and preserve status and sanitized error details. [SDK source](https://github.com/ONLYOFFICE/docspace-api-sdk-python)
