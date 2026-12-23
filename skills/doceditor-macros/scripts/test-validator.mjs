#!/usr/bin/env node
/**
 * Self-test for api-lookup.mjs: fills a temporary cache with the index fragments from
 * validator-tests/, runs each command against it and asserts the exit code and the output.
 * No network: the cache is fresh, so the script never downloads, and a dead proxy (a stubbed
 * fetch before Node 22.21 and on 23) makes any attempt fail loudly instead of passing on live data.
 * Exit code 1 when any expectation fails.
 */

import { chmodSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(HERE, "api-lookup.mjs");
const FIXTURES = path.join(HERE, "validator-tests");
const HOST = "api.onlyoffice.com";
const PDF = "https://api.onlyoffice.com/docs/office-api/usage-api/pdf-api";

// Built here rather than kept as a file: git normalizes .txt to LF, and this index must keep CRLF
// line ends, an entry without a description, a description with ": " in it and lines that only
// look like entries.
const PDF_INDEX = [
  "# ONLYOFFICE Docs: Office API — PDF API",
  "",
  "## ApiDocument",
  "",
  `- [ApiDocument.GetPage](${PDF}/ApiDocument/Methods/GetPage.md): Gets a page by index: zero-based.`,
  "",
  "## ApiPage",
  "",
  `- [ApiPage](${PDF}/ApiPage.md)`,
  `- [ApiPage.AddObject](${PDF}/ApiPage/Methods/AddObject.md): Adds an available object to a page.`,
  "- [ApiPage.Broken](no closing parenthesis",
  "- ApiPage.Plain: a bullet without a link",
  `  - [ApiPage.Indented](${PDF}/ApiPage/Methods/Indented.md): not at the start of the line`,
  "",
].join("\r\n");

const UID = process.getuid?.();
const CACHE_NAME = UID === undefined ? "onlyoffice-api-cache" : `onlyoffice-api-cache-${UID}`;
const home = mkdtempSync(path.join(tmpdir(), "api-lookup-test-"));
const cache = path.join(home, CACHE_NAME);
mkdirSync(cache);
// Written, not copied: Windows keeps a copied file's old modification time, and an old index
// counts as stale and gets refreshed from the network.
for (const file of readdirSync(FIXTURES)) {
  writeFileSync(path.join(cache, file), readFileSync(path.join(FIXTURES, file)));
}
writeFileSync(path.join(cache, "pdf.txt"), PDF_INDEX);

const DEAD_PROXY = "http://127.0.0.1:9";
const env = { ...process.env, TEMP: home, TMP: home, TMPDIR: home };
for (const key of ["NO_PROXY", "no_proxy", "https_proxy", "http_proxy"]) delete env[key];
Object.assign(env, { HTTPS_PROXY: DEAD_PROXY, HTTP_PROXY: DEAD_PROXY, NODE_USE_ENV_PROXY: "1" });

function run(args, extraEnv = {}) {
  const r = spawnSync(process.execPath, [...quiet, ...offline, SCRIPT, ...args], { env: withEnv(extraEnv), encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

function withEnv(extra) {
  const e = { ...env, ...extra };
  for (const [key, value] of Object.entries(extra)) if (value === undefined) delete e[key];
  return e;
}

// A path below a file: creating the cache folder there fails on every OS, as in a read-only sandbox.
const unwritable = path.join(cache, "pdf.txt", "tmp");
const noCache = { TEMP: unwritable, TMP: unwritable, TMPDIR: unwritable };
// The owner checks exist only where there are uids. A symlink to the fresh cache stands in for a
// folder another user planted: the script must not read through it.
const linkHome = path.join(home, "linked");
if (UID !== undefined) {
  chmodSync(cache, 0o755);
  mkdirSync(linkHome);
  symlinkSync(cache, path.join(linkHome, CACHE_NAME));
}
const linkedCache = { TEMP: linkHome, TMP: linkHome, TMPDIR: linkHome };
// Each in a folder of its own: a page saved as the index by an older version of the script, and a
// good index past its 3 days.
function cacheHome(dir, file, text, mtime) {
  const folder = path.join(home, dir, CACHE_NAME);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, file), text);
  if (mtime) utimesSync(path.join(folder, file), mtime, mtime);
  const at = path.join(home, dir);
  return { TEMP: at, TMP: at, TMPDIR: at };
}
const blockPage = cacheHome("block", "spreadsheet.txt", "<html><body>Access denied by proxy</body></html>\n");
const staleCopy = cacheHome("stale", "spreadsheet.txt", readFileSync(path.join(FIXTURES, "spreadsheet.txt")),
  new Date(Date.now() - 5 * 24 * 3600 * 1000));
const [major, minor] = process.versions.node.split(".").map(Number);
// NODE_USE_ENV_PROXY arrived in 22.21 and 24.0; Node 23 never got it
const envProxyWorks = major >= 24 || (major === 22 && minor >= 21);
// Node 22 warns on stderr that NODE_USE_ENV_PROXY is experimental; the script silences it the same way.
const quiet = envProxyWorks ? ["--disable-warning=UNDICI-EHPA"] : [];
// Before 22.21, and on 23, fetch ignores HTTPS_PROXY, so the dead proxy does not stop a download: the cases
// that expect one to fail would pass on live data online and fail differently offline. There a
// preloaded fetch fails the way the dead proxy does. --require, not --import: Node 18.12 has no --import.
const offlineStub = path.join(home, "offline-fetch.cjs");
writeFileSync(offlineStub, `globalThis.fetch = async () => {
  const cause = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:9"), { code: "ECONNREFUSED" });
  throw new TypeError("fetch failed", { cause });
};\n`);
const offline = envProxyWorks ? [] : ["--require", offlineStub];

const lines = (text) => text.split(/\r?\n/).filter(Boolean);
const names = (out) => lines(out).filter((l) => !l.startsWith(" ")).map((l) => l.split(" — ")[0]);

// `has`/`lacks`: regexes over stdout; `err`: regex over stderr (otherwise stderr must be empty);
// `test`: any other check on the result, returns an error text or nothing.
const CASES = [
  // search
  { name: "search ranks the name match first", args: ["search", "spreadsheet", "fill", "color"],
    test: (r) => names(r.out)[0] === "ApiRange.SetFillColor" || `first hit ${names(r.out)[0]}` },
  { name: "search prints the page URL under each hit", args: ["search", "spreadsheet", "fill", "color"],
    has: [/^ {4}https:\/\/api\.onlyoffice\.com\/docs\/office-api\/usage-api\/spreadsheet-api\/ApiRange\/Methods\/SetFillColor\.md$/m] },
  { name: "a class name in the query filters by class", args: ["search", "spreadsheet", "ApiWorksheet", "range"],
    test: (r) => same(names(r.out), ["ApiWorksheet.GetRange", "ApiWorksheet.GetUsedRange"]) },
  { name: "'api' filters by the Api class, not by substring", args: ["search", "spreadsheet", "api", "range"],
    test: (r) => same(names(r.out), ["Api.GetRange", "Api"]) },
  { name: "search falls back to the best partial match", args: ["search", "spreadsheet", "fill", "zebra"],
    has: [/^No entry matches all words; showing entries matching 1 of 2\.$/m, /^ApiRange\.SetFillColor — /m] },
  { name: "search with no match at all", args: ["search", "spreadsheet", "zebra"], has: [/^No matches\./] },
  { name: "--limit cuts the list and says how many are left", args: ["search", "spreadsheet", "color", "--limit", "1"],
    has: [/^\.\.\. 2 more; narrow the query or pass --limit\.$/m], test: (r) => names(r.out).length === 2 || r.out },

  // class
  { name: "class lists the methods and the URL pattern", args: ["class", "spreadsheet", "ApiRange"],
    has: [/^ApiRange — Class representing a range\.$/m, /^Methods \(6\); page URL pattern: https:\/\/api\.onlyoffice\.com\/docs\/office-api\/usage-api\/spreadsheet-api\/ApiRange\/Methods\/<Method>\.md$/m,
      /^ {2}SetFillColor — /m, /^ {2}ForEach — /m] },
  { name: "class without a class page still lists methods", args: ["class", "presentation", "ApiSlide"],
    has: [/^Methods \(1\)/m], lacks: [/^ApiSlide — /m] },
  { name: "an unknown class suggests similar ones", args: ["class", "spreadsheet", "Range"],
    exit: 1, err: /^No class 'Range' in the spreadsheet API\. Similar: ApiRange$/m },

  // check
  { name: "check confirms existing methods", args: ["check", "spreadsheet", "ApiRange.SetFillColor", "Api.GetActiveSheet"],
    has: [/^2 of 2 found\. Nothing to fix; this result is for you, not for the answer\.$/m], lacks: [/[✗?] /] },
  { name: "check marks a missing method and where it exists", args: ["check", "spreadsheet", "ApiWorksheet.SetFillColor"],
    has: [/^✗ ApiWorksheet\.SetFillColor — not in the spreadsheet API\. exists on: ApiRange$/m, /^0 of 1 found; fix the 1 marked/m] },
  { name: "check suggests the class's similar methods", args: ["check", "spreadsheet", "ApiRange.SetFill"],
    has: [/^✗ ApiRange\.SetFill — not in the spreadsheet API\. ApiRange has: SetFillColor$/m] },
  { name: "check marks an unknown class", args: ["check", "spreadsheet", "ApiCell.SetValue"],
    has: [/^✗ ApiCell\.SetValue — no class ApiCell in the spreadsheet API\.$/m] },
  { name: "check asks for Class.Method", args: ["check", "spreadsheet", "SetFillColor"],
    has: [/^\? SetFillColor — write Class\.Method/m] },
  { name: "check counts only what is missing", args: ["check", "spreadsheet", "ApiRange.SetValue", "ApiRange.SetText", "Api.GetSheet"],
    has: [/^1 of 3 found; fix the 2 marked/m] },
  { name: "a method from another editor is missing", args: ["check", "presentation", "ApiParagraph.AddText"],
    has: [/^✗ ApiParagraph\.AddText — no class ApiParagraph in the presentation API\./m] },
  { name: "form also accepts the Document API", args: ["check", "form", "ApiTextForm.SetText", "ApiParagraph.AddText", "Api.GetDocument"],
    has: [/^3 of 3 found\. Nothing to fix; this result is for you, not for the answer\.$/m] },
  { name: "document does not accept the Form API", args: ["check", "document", "ApiTextForm.SetText"],
    has: [/^✗ ApiTextForm\.SetText — no class ApiTextForm/m] },
  { name: "check marks a deprecated method but counts it as found", args: ["check", "presentation", "ApiShape.GetDocContent", "ApiShape.GetContent"],
    has: [/^! ApiShape\.GetDocContent — Deprecated in 6\.2\./m, /^2 of 2 found; replace the 1 deprecated marked ! above\.$/m], lacks: [/GetContent —/] },
  { name: "check reports missing and deprecated methods together", args: ["check", "presentation", "ApiShape.GetDocContent", "ApiSlide.GetShapes"],
    has: [/^✗ ApiSlide\.GetShapes — /m, /^1 of 2 found; fix the 1 marked ✗\/\? above; replace the 1 deprecated marked ! above\.$/m] },

  // editor names
  ...[["docx", "document"], ["word", "document"], ["text", "document"], ["doc", "document"]]
    .map(([alias]) => ({ name: `alias ${alias} → document`, args: ["check", alias, "ApiParagraph.AddText"], has: [/^1 of 1 found\./m] })),
  ...[["xlsx"], ["sheet"], ["excel"], ["spreadsheets"]]
    .map(([alias]) => ({ name: `alias ${alias} → spreadsheet`, args: ["check", alias, "ApiRange.SetValue"], has: [/^1 of 1 found\./m] })),
  ...[["pptx"], ["slide"], ["slides"]]
    .map(([alias]) => ({ name: `alias ${alias} → presentation`, args: ["check", alias, "ApiSlide.GetAllShapes"], has: [/^1 of 1 found\./m] })),
  { name: "alias forms → form", args: ["check", "forms", "ApiTextForm.GetText"], has: [/^1 of 1 found\./m] },
  { name: "alias pdf-api → pdf", args: ["check", "pdf-api", "ApiPage.AddObject"], has: [/^1 of 1 found\./m] },
  { name: "editor names ignore case", args: ["check", "XLSX", "ApiRange.SetValue"], has: [/^1 of 1 found\./m] },
  { name: "'table' is ambiguous", args: ["search", "table", "row"], exit: 1, err: /^'table' is ambiguous: a table in a text document → document/m },
  { name: "'cell' is ambiguous", args: ["class", "cell", "ApiRange"], exit: 1, err: /^'cell' is ambiguous: /m },
  { name: "an unknown editor", args: ["check", "visio", "Api.GetDocument"], exit: 1, err: /^Unknown editor 'visio'\. Use: document, spreadsheet, presentation, form, pdf\.$/m },

  // index parsing (pdf.txt: CRLF and lines that are not entries)
  { name: "CRLF index: entries are read, look-alikes are not", args: ["class", "pdf", "ApiPage"],
    has: [/^Methods \(1\);/m, /^ {2}AddObject — Adds an available object to a page\.$/m], lacks: [/Broken|Plain|Indented/] },
  { name: "an entry without a description", args: ["class", "pdf", "ApiPage"],
    has: [/^ApiPage — $/m, /^ {4}https:\/\/api\.onlyoffice\.com\/docs\/office-api\/usage-api\/pdf-api\/ApiPage\.md$/m] },
  { name: "a description keeps its own colon", args: ["search", "pdf", "zero-based"],
    has: [/^ApiDocument\.GetPage — Gets a page by index: zero-based\.$/m] },

  // samples
  { name: "samples for one editor", args: ["samples", "--editor", "xlsx", "color"],
    test: (r) => same(names(r.out), ["Change cell background color", "Change cell font color"]) },
  { name: "samples across editors", args: ["samples", "chart"], test: (r) => same(names(r.out), ["Add chart"]) },
  { name: "samples skip the guides", args: ["samples", "overview"], has: [/^No matching samples\.$/m] },
  { name: "samples for forms come from the PDF editor", args: ["samples", "--editor", "form"],
    test: (r) => same(names(r.out), ["Add state from zip code"]) },
  { name: "samples --limit", args: ["samples", "--limit", "2"], test: (r) => names(r.out).length === 2 || r.out },

  // doc: only the host check runs offline
  // Built from HOST so that sync-sources treats these deliberately bad URLs as placeholders, not as links.
  ...["https://example.com/x.md", `https://${HOST}.evil.com/x.md`, `http://${HOST}/x.md`,
    `https://${HOST}:8443/x.md`, `https://user:pass@${HOST}/x.md`]
    .map((url) => ({ name: `doc refuses ${url}`, args: ["doc", "document", url], exit: 1,
      err: new RegExp(`^Refused ${escape(url)}: only ${escape(`https://${HOST}/`)} pages can be fetched\\.$`, "m") })),

  // cache and proxy
  { name: "an unwritable cache folder is not fatal: the index is downloaded",
    args: ["check", "spreadsheet", "ApiRange.SetFillColor"], env: noCache,
    exit: 1, err: /^Cannot download https:\/\/api\.onlyoffice\.com\/\S+\/spreadsheet-api\/llms\.txt: .*ECONNREFUSED/m,
    test: (r) => !/\bat \S+ \(/.test(r.err) || "stack trace in stderr" },
  { name: "a cached file with no index entries is not an index",
    args: ["check", "spreadsheet", "ApiRange.SetFillColor"], env: blockPage, exit: 1,
    err: /^Cannot download https:\/\/api\.onlyoffice\.com\/\S+\/spreadsheet-api\/llms\.txt: /m,
    lacks: [/✗/] },
  { name: "a stale index is used when the refresh fails",
    args: ["check", "spreadsheet", "ApiRange.SetFillColor"], env: staleCopy,
    has: [/^1 of 1 found/m], err: /^Warning: cannot refresh \S+: .*Using the cached index from 5 days ago/m },
  ...(UID !== undefined ? [
    { name: "a cache folder that is a symlink is not read",
      args: ["check", "spreadsheet", "ApiRange.SetFillColor"], env: linkedCache, exit: 1,
      err: /^Warning: not using \S+: it is not a private folder of this user\.[^]*^Cannot download /m },
    { name: "the cache folder is made private",
      args: ["check", "spreadsheet", "ApiRange.SetFillColor"],
      test: () => (statSync(cache).mode & 0o777) === 0o700 || `mode ${(statSync(cache).mode & 0o777).toString(8)}` },
  ] : []),
  ...(envProxyWorks ? [{ name: "HTTPS_PROXY is used without NODE_USE_ENV_PROXY",
    args: ["check", "spreadsheet", "ApiRange.SetFillColor"], env: { ...noCache, NODE_USE_ENV_PROXY: undefined },
    exit: 1, err: /ECONNREFUSED 127\.0\.0\.1:9/, test: (r) => !/Warning/.test(r.err) || "a Node warning in stderr" }] : []),

  // arguments
  { name: "--help", args: ["--help"], has: [/^Look up the ONLYOFFICE Office API/] },
  { name: "no command", args: [], exit: 2, err: /^Missing command: search, class, doc, check or samples\. Run with --help for usage\.$/m },
  { name: "unknown command", args: ["find", "document", "x"], exit: 2, err: /^Unknown command 'find'\./m },
  { name: "missing argument", args: ["class", "spreadsheet"], exit: 2, err: /^'class' needs <className>\./m },
  { name: "missing words", args: ["check", "spreadsheet"], exit: 2, err: /^'check' needs <methods>\./m },
  { name: "too many arguments", args: ["class", "spreadsheet", "ApiRange", "extra"], exit: 2, err: /^Too many arguments for 'class': extra\./m },
  { name: "--limit many is refused", args: ["search", "spreadsheet", "x", "--limit=many"], exit: 2, err: /^--limit must be a positive whole number, not 'many'\./m },
  { name: "--limit -1 is refused", args: ["search", "spreadsheet", "x", "--limit=-1"], exit: 2, err: /^--limit must be a positive whole number, not '-1'\./m },
  { name: "--limit 0 is refused", args: ["search", "spreadsheet", "x", "--limit=0"], exit: 2, err: /^--limit must be a positive whole number, not '0'\./m },
  { name: "--limit 1.5 is refused", args: ["search", "spreadsheet", "x", "--limit=1.5"], exit: 2, err: /^--limit must be a positive whole number, not '1\.5'\./m },
  { name: "--limit on a command without it", args: ["check", "spreadsheet", "Api.GetRange", "--limit", "1"], exit: 2, err: /^'check' has no --limit option\./m },
  { name: "--editor on a command without it", args: ["search", "spreadsheet", "x", "--editor", "pdf"], exit: 2, err: /^'search' has no --editor option\./m },
  { name: "an unknown option", args: ["search", "spreadsheet", "x", "--verbose"], exit: 2, err: /Run with --help for usage\.$/m },
];

function same(got, want) {
  return JSON.stringify(got) === JSON.stringify(want) || `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`;
}

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

let failed = 0;
for (const c of CASES) {
  const r = run(c.args, c.env);
  const problems = [];
  const exit = c.exit ?? 0;
  if (r.code !== exit) problems.push(`exit ${r.code} (want ${exit})`);
  for (const re of c.has ?? []) if (!re.test(r.out)) problems.push(`stdout lacks ${re}`);
  for (const re of c.lacks ?? []) if (re.test(r.out)) problems.push(`stdout has ${re}`);
  if (c.err ? !c.err.test(r.err) : r.err) problems.push(c.err ? `stderr lacks ${c.err}` : "stderr is not empty");
  const extra = c.test?.(r);
  if (typeof extra === "string") problems.push(extra);
  if (problems.length) {
    failed++;
    console.log(`FAIL ${c.name}\n     ${problems.join("\n     ")}`);
    console.log(`     stdout: ${r.out.trim().replace(/\n/g, "\n             ")}`);
    if (r.err) console.log(`     stderr: ${r.err.trim()}`);
  } else {
    console.log(`ok   ${c.name}`);
  }
}
rmSync(home, { recursive: true, force: true });

console.log(failed ? `\n${failed} failed` : `\nall ${CASES.length} passed`);
process.exit(failed ? 1 : 0);
