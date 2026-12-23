# scripts/

What the lookup script does, and how it is kept in step with the documentation site. The commands
an agent runs are in [SKILL.md](../SKILL.md); this page is for whoever maintains the script.

**`api-lookup.mjs`** answers questions about the Office API from the documentation's `llms.txt`
indexes, which are too big to read into context (250-470 KB each), and prints only the matching
lines:

- `search`, `class`, `check` read the per-editor index (`document`, `spreadsheet`, `presentation`,
  `form`, `pdf`); `check` for `form` also reads the `document` index, since a form macro calls the
  Document API too. It marks a method `!` when its index description starts with "Deprecated"; a
  deprecation stated elsewhere, such as one form of a method's parameters, is not seen. When nothing
  is missing or deprecated, its last line adds that the result is not for the answer: without it agents
  opened the answer with "All 12 methods exist". `samples` reads the Macros index and keeps the entries under `/samples/`.
- `doc` fetches one page (`<Class>.md` or `<Class>/Methods/<Method>.md`) and prints it without the
  front matter.
- Editor aliases (`xlsx`, `word`, `pptx`, ...) live in `ALIASES`. `table` and `cell` are refused
  as ambiguous (`AMBIGUOUS`): the spreadsheet API has no `ApiTable`, so a guess sends the lookup to
  the wrong API.

Network: only `api.onlyoffice.com` over HTTPS, read-only. `ALLOWED_HOST` is compared with the exact
host name; a URL with another scheme, a port or credentials is refused, and so is each redirect
target, before it is requested. `HTTPS_PROXY` is applied on Node 22.21+ and 24+, not on 23: 24.14+ applies it in
process, older versions get `NODE_USE_ENV_PROXY=1` and the script restarts itself once with it.
Agent sandboxes (Claude Code, `claude plugin eval`) reach the network only through such a proxy.
The system certificate store is added on 22.19+ and 24.5+, not on 23. Elsewhere the error says what to set.

Cache: `<os.tmpdir()>/onlyoffice-api-cache-<uid>/<name>.txt` (no `-<uid>` on Windows), refreshed
after 3 days. If the refresh fails, the old index is used with a warning; with no index and no
network the command exits 1. A response without a single index entry counts as a failed refresh,
not as an empty index: a proxy block page, a maintenance page or a changed `llms.txt` format would
otherwise replace a good copy, and `check` would mark every real method `✗`. A cached file with no
entries counts as missing. The index is replaced atomically (temporary file and rename), so
parallel runs never see half a file. `doc` pages are not cached. If the cache folder cannot be
created (a sandbox with no writable folder), the index is downloaded on every run and kept only in
memory.

On Linux `os.tmpdir()` is usually the shared `/tmp`, and the index lines reach the agent's context,
so another user must not be able to plant them. The folder is created with mode `0700` (a looser
mode is tightened) and used only when it is a real directory owned by the current user, not a
symlink; otherwise the script warns and keeps the index in memory. An index file owned by someone
else counts as missing. Windows has no uids; its temp folder belongs to the user.

Exit codes: 0 - done, including a `check` that found missing or deprecated methods (the `✗` and `!`
lines are the answer); 1 - the lookup failed (unknown editor or class, no network, a refused URL); 2 - wrong
arguments.

**`test-validator.mjs`** writes the index fragments from `validator-tests/` (cut from the real
indexes) plus a CRLF index with malformed lines into a temporary cache, points `os.tmpdir()` at it
and runs every command against it, asserting the exit code and the output. A dead `HTTPS_PROXY`
makes any download attempt fail instead of passing on live data, so the test runs offline. Node
before 22.21, and Node 23, ignore the proxy in `fetch`; there the test preloads (`--require`) a `fetch` that
fails with the same `ECONNREFUSED`, so the result does not depend on the network. Some
cases rely on that failure, to show that an unwritable cache folder is not fatal, that a stale index
is used when the refresh fails, that a cached page with no entries is not taken for an index, that
the proxy is used without `NODE_USE_ENV_PROXY` (Node 22.21+ and 24+ only) and, on Linux and macOS, that a
cache folder planted as a symlink is not read. A fresh download with no entries cannot be staged
offline; it takes the same path as the cached page. Run it after any change to the script, on
Windows and once under Linux or WSL: the owner checks run only where there are uids.

## Keeping it in step

The script depends on two things the site may change:

- The index URLs in `INDEX_URLS` and the page layout in `cmdDoc` and `cmdClass`
  (`<editor>-api/<Class>/Methods/<Method>.md`). If `search` finds nothing or `doc` returns 404 for a
  method that exists, open `https://api.onlyoffice.com/docs/office-api/llms.txt` and compare.
- The entry line format, parsed by `ENTRY`: `- [Class.Method](url): description`, one per line;
  anything else is skipped. If the format changes, every command starts answering "No matches" or
  "no class": update `ENTRY`, refresh the fixtures and add a case for the new form.

To refresh the fixtures, take the same entries from the current indexes (the cache after any run
holds them) and keep each file small: a few classes per editor, enough for the cases in
`test-validator.mjs`.
