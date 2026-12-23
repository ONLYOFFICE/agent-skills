#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { chmodSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import tls from "node:tls";
import { parseArgs } from "node:util";

const USAGE = `Look up the ONLYOFFICE Office API without loading whole documentation indexes.

The per-editor llms.txt indexes are 250-470 KB each, far too big to read into
context, so this script downloads them once, caches them, and prints only the
matching lines.

  node api-lookup.mjs search  <editor> <words...> [--limit N]  find classes/methods by name or description
  node api-lookup.mjs class   <editor> <ClassName>             list all methods of one class
  node api-lookup.mjs doc     <editor> <Class.Method | Class | URL>  print one documentation page
  node api-lookup.mjs check   <editor> <Class.Method...>       confirm that every method a macro calls exists and is not deprecated
  node api-lookup.mjs samples [--editor E] <words...> [--limit N]  find official macro samples

editor: document | spreadsheet | presentation | form | pdf
(aliases: docx/word/text, xlsx/sheet/excel, pptx/slide, forms, pdf-api)`;

const ALLOWED_HOST = "api.onlyoffice.com";
const INDEX_URLS = {
  document: "https://api.onlyoffice.com/docs/office-api/usage-api/document-api/llms.txt",
  spreadsheet: "https://api.onlyoffice.com/docs/office-api/usage-api/spreadsheet-api/llms.txt",
  presentation: "https://api.onlyoffice.com/docs/office-api/usage-api/presentation-api/llms.txt",
  form: "https://api.onlyoffice.com/docs/office-api/usage-api/form-api/llms.txt",
  pdf: "https://api.onlyoffice.com/docs/office-api/usage-api/pdf-api/llms.txt",
  macros: "https://api.onlyoffice.com/docs/macros/llms.txt",
};
// Not a literal URL: the base itself answers 404, and sync-sources --verify requests every literal link.
const API_BASE = `https://${ALLOWED_HOST}/docs/office-api/usage-api`;
const EDITORS = ["document", "spreadsheet", "presentation", "form", "pdf"];
const ALIASES = {
  docx: "document", doc: "document", word: "document", text: "document", documents: "document",
  xlsx: "spreadsheet", sheet: "spreadsheet", excel: "spreadsheet", spreadsheets: "spreadsheet",
  pptx: "presentation", slide: "presentation", slides: "presentation", presentations: "presentation",
  forms: "form", "pdf-api": "pdf",
};
// Tables and table cells exist in documents and presentations as well; the spreadsheet API
// has no ApiTable at all, so guessing an editor here sends the lookup to the wrong API.
const AMBIGUOUS = {
  table: "a table in a text document → document, in a presentation → presentation, " +
    "a spreadsheet → spreadsheet",
  cell: "a table cell in a text document → document, in a presentation → presentation, " +
    "a spreadsheet cell → spreadsheet",
};
const SAMPLE_FOLDERS = {
  document: "document-editor", spreadsheet: "spreadsheet-editor",
  presentation: "presentation-editor", pdf: "pdf-editor", form: "pdf-editor",
};
// On Linux os.tmpdir() is usually the shared /tmp: another user could create the folder first and
// plant index lines that end up in the agent's context. So the folder is per user, private, and
// used only while this user owns it. Windows has no uid, and its temp folder is the user's own.
const UID = process.getuid?.();
const CACHE_DIR = join(tmpdir(), UID === undefined ? "onlyoffice-api-cache" : `onlyoffice-api-cache-${UID}`);
const CACHE_TTL_MS = 3 * 24 * 3600 * 1000;
const ENTRY = /^- \[([^\]]+)\]\((\S+?)\)(?::\s*(.*))?$/;
const DEPRECATED = /^deprecated\b/i;
const LINE_BREAK = /\r\n|\r|\n/;
const MAX_REDIRECTS = 10;

class Failure extends Error {
  constructor(message, exitCode = 1) {
    super(message);
    this.exitCode = exitCode;
  }
}

const usageError = (message) => new Failure(`${message} Run with --help for usage.`, 2);

function editorName(value) {
  const v = value.toLowerCase();
  if (Object.hasOwn(AMBIGUOUS, v)) throw new Failure(`'${value}' is ambiguous: ${AMBIGUOUS[v]}.`);
  const name = ALIASES[v] ?? v;
  if (!EDITORS.includes(name)) {
    throw new Failure(`Unknown editor '${value}'. Use: document, spreadsheet, presentation, form, pdf.`);
  }
  return name;
}

function isAllowed(url) {
  // Exact host match: a prefix or substring check lets "api.onlyoffice.com.evil.com" through.
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === ALLOWED_HOST && u.port === "" && !u.username && !u.password;
  } catch {
    return false;
  }
}

let networkReady = false;

// By default fetch ignores HTTPS_PROXY and the system certificate store, which breaks the
// script behind a corporate (TLS-inspecting) proxy. Older Node versions lack both switches;
// describeError() then tells the user what to set instead.
function prepareNetwork() {
  if (networkReady) return;
  networkReady = true;
  if (proxyFromEnv() && typeof http.setGlobalProxyFromEnv === "function") http.setGlobalProxyFromEnv();
  if (typeof tls.setDefaultCACertificates === "function") {
    try {
      const certs = new Set([...tls.getCACertificates("default"), ...tls.getCACertificates("system")]);
      tls.setDefaultCACertificates([...certs]);
    } catch {
      // Keep Node's bundled store if the system one cannot be read.
    }
  }
}

function proxyFromEnv() {
  const env = process.env;
  return env.HTTPS_PROXY || env.https_proxy || env.HTTP_PROXY || env.http_proxy || "";
}

// NODE_USE_ENV_PROXY arrived in 22.21 and 24.0; Node 23 never got it
function envProxySupported() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  return major >= 24 || (major === 22 && minor >= 21);
}

function describeError(e) {
  const cause = e?.cause;
  const code = cause?.code ?? e?.code ?? "";
  let text = cause ? `${e.message}: ${cause.message ?? cause}` : String(e?.message ?? e);
  if (e?.name === "TimeoutError") text = "no answer within 60 seconds";
  const hints = [];
  if (/CERT|SELF_SIGNED|ISSUER/.test(code)) {
    // Where setDefaultCACertificates exists the system store is already trusted, so a newer Node would not help
    const newerNode = typeof tls.setDefaultCACertificates === "function" ? ""
      : ", or use Node 22.19+ or 24.5+, where this script also trusts the system store";
    hints.push("the certificate is not trusted (a TLS-inspecting corporate proxy?): set NODE_EXTRA_CA_CERTS " +
      `to the proxy's root certificate (.pem)${newerNode}`);
  }
  if (proxyFromEnv() && !envProxySupported()) {
    hints.push("a proxy is set, and Node before 22.21, or Node 23, cannot send fetch through it: use Node 22.21+ or 24+");
  }
  return text + (hints.length ? `. Hint: ${hints.join("; ")}` : "");
}

async function fetchText(url) {
  if (!isAllowed(url)) throw new Error(`only https://${ALLOWED_HOST}/ pages can be fetched`);
  prepareNetwork();
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    // Each redirect target is checked before it is requested, not after following it.
    const res = await fetch(url, {
      headers: { "User-Agent": "api-lookup-script" },
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
    });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      const next = new URL(location, url).href;
      if (!isAllowed(next)) throw new Error(`redirect to ${next} refused: only https://${ALLOWED_HOST}/ is allowed`);
      url = next;
      continue;
    }
    if (!res.ok) throw new Error(`HTTP Error ${res.status}: ${res.statusText}`);
    return await res.text();
  }
  throw new Error(`more than ${MAX_REDIRECTS} redirects`);
}

const ownedBy = (st) => UID === undefined || st.uid === UID;

function cacheAge(path) {
  try {
    const st = lstatSync(path);
    return st.isFile() && ownedBy(st) ? Date.now() - st.mtimeMs : null;
  } catch {
    return null;
  }
}

let cacheChecked;
const cacheUsable = () => (cacheChecked ??= checkCacheDir());

function checkCacheDir() {
  try {
    mkdirSync(CACHE_DIR, { recursive: true, mode: 0o700 });
  } catch {
    return false;
  }
  try {
    // lstat: a symlink planted under the folder's name is not a directory
    const st = lstatSync(CACHE_DIR);
    if (st.isDirectory() && ownedBy(st)) {
      if (UID !== undefined && st.mode & 0o077) chmodSync(CACHE_DIR, 0o700);
      return true;
    }
  } catch {
    // fall through to the warning
  }
  process.stderr.write(`Warning: not using ${CACHE_DIR}: it is not a private folder of this user. ` +
    "Downloading the index instead.\n");
  return false;
}

async function loadIndex(name) {
  // Agent sandboxes may give no writable folder at all: then the index lives only in memory.
  const usable = cacheUsable();
  const path = join(CACHE_DIR, `${name}.txt`);
  const age = usable ? cacheAge(path) : null;
  // A cached file without entries (written before this check existed) counts as missing
  const cached = age === null ? null : parseIndex(readFileSync(path, "utf8"));
  const haveCached = cached !== null && cached.length > 0;
  if (haveCached && age <= CACHE_TTL_MS) return cached;

  let text;
  try {
    text = await fetchText(INDEX_URLS[name]);
  } catch (e) {
    return staleOrFail(name, haveCached ? cached : null, age, describeError(e));
  }
  const entries = parseIndex(text);
  // A 200 that is a proxy block page, a maintenance page or a reformatted llms.txt would
  // otherwise replace a good copy, and `check` would report every real method as missing.
  if (entries.length === 0) {
    return staleOrFail(name, haveCached ? cached : null, age,
      "the response has no index entries (a proxy or maintenance page, or a changed llms.txt format)");
  }
  if (usable) {
    // Replace atomically: a parallel or interrupted run must never see a half-written index.
    // On Windows the rename fails with EPERM while another run reads the file; the fresh
    // text is still used, only the cache stays old until the next run.
    const tmp = join(CACHE_DIR, `${name}.${process.pid}.${Date.now()}.tmp`);
    try {
      writeFileSync(tmp, text, "utf8");
      renameSync(tmp, path);
    } catch {
      rmSync(tmp, { force: true });
    }
  }
  return entries;
}

function staleOrFail(name, cached, age, reason) {
  if (!cached) throw new Failure(`Cannot download ${INDEX_URLS[name]}: ${reason}`);
  process.stderr.write(`Warning: cannot refresh ${INDEX_URLS[name]}: ${reason}. Using the cached ` +
    `index from ${(age / 86400000).toFixed(0)} days ago; methods added since then may be missing.\n`);
  return cached;
}

function parseIndex(text) {
  const entries = [];
  for (const line of text.split(LINE_BREAK)) {
    const m = ENTRY.exec(line);
    if (m) entries.push({ name: m[1], url: m[2], desc: (m[3] ?? "").trim() });
  }
  return entries;
}

function shorten(text, limit = 160) {
  const chars = [...text];
  return chars.length <= limit ? text : chars.slice(0, limit - 1).join("") + "…";
}

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sortedUnique = (items) => [...new Set(items)].sort(byText);
const className = (name) => name.split(".")[0];
const afterDot = (name) => (name.includes(".") ? name.slice(name.indexOf(".") + 1) : name);

async function cmdSearch({ editor, words: allWords, limit }) {
  const entries = await loadIndex(editorName(editor));
  const classes = new Set(entries.map((e) => className(e.name).toLowerCase()));
  // "Api" is a substring of every class name, so a class word must filter by class, not by substring.
  const lower = allWords.map((w) => w.toLowerCase());
  const classFilter = lower.filter((w) => classes.has(w));
  const words = lower.filter((w) => !classes.has(w));
  const scored = [];
  for (const { name, url, desc } of entries) {
    if (classFilter.length && !classFilter.includes(className(name).toLowerCase())) continue;
    const hayName = name.toLowerCase();
    const hay = `${name} ${desc}`.toLowerCase();
    scored.push({
      matched: words.filter((w) => hay.includes(w)).length,
      inName: words.filter((w) => hayName.includes(w)).length,
      name, url, desc,
    });
  }
  const order = (a, b) => b.inName - a.inName || byText(a.name, b.name);
  let hits = scored.filter((h) => h.matched === words.length);
  if (hits.length) {
    hits.sort(order);
  } else {
    const best = Math.max(0, ...scored.map((h) => h.matched));
    hits = best ? scored.filter((h) => h.matched === best).sort(order) : [];
    if (!hits.length) {
      console.log("No matches. Try other English API terms (fill, color, cell, paragraph...) or the 'class' command.");
      return;
    }
    console.log(`No entry matches all words; showing entries matching ${best} of ${words.length}.`);
  }
  for (const { name, url, desc } of hits.slice(0, limit)) console.log(`${name} — ${shorten(desc)}\n    ${url}`);
  if (hits.length > limit) console.log(`... ${hits.length - limit} more; narrow the query or pass --limit.`);
}

async function cmdClass({ editor: editorArg, className: cls }) {
  const editor = editorName(editorArg);
  const entries = await loadIndex(editor);
  const head = entries.filter((e) => e.name === cls);
  const methods = entries.filter((e) => e.name.startsWith(cls + "."));
  if (!head.length && !methods.length) {
    const similar = sortedUnique(entries.map((e) => className(e.name))
      .filter((c) => c.toLowerCase().includes(cls.toLowerCase())));
    throw new Failure(`No class '${cls}' in the ${editor} API.` + (similar.length ? ` Similar: ${similar.join(", ")}` : ""));
  }
  if (head.length) console.log(`${cls} — ${head[0].desc}\n    ${head[0].url}`);
  console.log(`Methods (${methods.length}); page URL pattern: ${API_BASE}/${editor}-api/${cls}/Methods/<Method>.md`);
  for (const { name, desc } of methods) console.log(`  ${afterDot(name)} — ${shorten(desc, 120)}`);
}

async function cmdDoc({ editor, target }) {
  let url;
  if (target.startsWith("http")) {
    url = target;
    if (!isAllowed(url)) throw new Failure(`Refused ${url}: only https://${ALLOWED_HOST}/ pages can be fetched.`);
  } else {
    const api = `${API_BASE}/${editorName(editor)}-api`;
    url = target.includes(".")
      ? `${api}/${className(target)}/Methods/${afterDot(target)}.md`
      : `${api}/${target}.md`;
  }
  let text;
  try {
    text = await fetchText(url);
  } catch (e) {
    throw new Failure(`Cannot fetch ${url}: ${describeError(e)}. Check the exact name with the 'search' or 'class' command.`);
  }
  text = text.replace(/^---\n[\s\S]*?\n---\n/, "").replace(/^import .*\n/gm, "");
  console.log(`Source: ${url}\n`);
  console.log(text.trim());
}

async function cmdCheck({ editor: editorArg, methods: targets }) {
  const editor = editorName(editorArg);
  let entries = await loadIndex(editor);
  // A form is a text document plus fields, so its macros also call the Document API.
  if (editor === "form") entries = entries.concat(await loadIndex("document"));
  const names = new Set(entries.map((e) => e.name));
  const classes = new Set([...names].map(className));
  const deprecated = new Map(entries.filter((e) => DEPRECATED.test(e.desc)).map((e) => [e.name, e.desc]));
  let missing = 0;
  let outdated = 0;
  for (const target of targets) {
    if (deprecated.has(target)) {
      outdated++;
      console.log(`! ${target} — ${shorten(deprecated.get(target))}`);
    }
    if (names.has(target)) continue;
    missing++;
    const dot = target.indexOf(".");
    const cls = dot < 0 ? target : target.slice(0, dot);
    const method = dot < 0 ? "" : target.slice(dot + 1);
    if (!method) {
      console.log(`? ${target} — write Class.Method, e.g. ApiRange.SetFillColor`);
      continue;
    }
    if (!classes.has(cls)) {
      const similar = [...classes].filter((c) => c.toLowerCase().includes(cls.toLowerCase())).sort(byText);
      console.log(`✗ ${target} — no class ${cls} in the ${editor} API.` +
        (similar.length ? ` Similar: ${similar.slice(0, 8).join(", ")}` : ""));
      continue;
    }
    const elsewhere = [...names].filter((n) => afterDot(n) === method).map(className).sort(byText);
    const near = sortedUnique([...names]
      .filter((n) => n.startsWith(cls + ".") && afterDot(n).toLowerCase().includes(method.toLowerCase()))
      .map(afterDot));
    const hint = [];
    if (elsewhere.length) hint.push(`exists on: ${elsewhere.slice(0, 8).join(", ")}`);
    if (near.length) hint.push(`${cls} has: ${near.slice(0, 8).join(", ")}`);
    console.log(`✗ ${target} — not in the ${editor} API.` + (hint.length ? ` ${hint.join("; ")}` : ""));
  }
  const checked = targets.length;
  // Without the last sentence agents opened their answer with "All 12 methods exist", which tells
  // a non-programmer nothing
  const clean = missing || outdated ? "" : " Nothing to fix; this result is for you, not for the answer.";
  console.log(`${checked - missing} of ${checked} found` + (missing ? `; fix the ${missing} marked ✗/? above` : "") +
    (outdated ? `; replace the ${outdated} deprecated marked ! above` : "") + "." + clean);
}

async function cmdSamples({ editor, words, limit }) {
  const lower = words.map((w) => w.toLowerCase());
  const folder = editor ? SAMPLE_FOLDERS[editorName(editor)] : null;
  const hits = [];
  for (const { name, url, desc } of await loadIndex("macros")) {
    if (!url.includes("/samples/") || (folder && !url.includes(`/${folder}/`))) continue;
    const hay = `${name} ${desc} ${url}`.toLowerCase();
    if (lower.every((w) => hay.includes(w))) hits.push({ name, url, desc });
  }
  if (!hits.length) console.log("No matching samples.");
  for (const { name, url, desc } of hits.slice(0, limit)) console.log(`${name} — ${desc}\n    ${url}`);
}

const COMMANDS = {
  search: { run: cmdSearch, positionals: ["editor", "words..."], limit: 25 },
  class: { run: cmdClass, positionals: ["editor", "className"] },
  doc: { run: cmdDoc, positionals: ["editor", "target"] },
  check: { run: cmdCheck, positionals: ["editor", "methods..."] },
  samples: { run: cmdSamples, positionals: ["words*"], limit: 15, editorOption: true },
};

function parse(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: { limit: { type: "string" }, editor: { type: "string" }, help: { type: "boolean", short: "h" } },
    });
  } catch (e) {
    throw usageError(e.message);
  }
  const { values, positionals } = parsed;
  if (values.help) return null;
  const [command, ...rest] = positionals;
  const spec = COMMANDS[command];
  if (!spec) {
    throw usageError(command ? `Unknown command '${command}'.` : "Missing command: search, class, doc, check or samples.");
  }
  if (values.limit !== undefined && !spec.limit) throw usageError(`'${command}' has no --limit option.`);
  if (values.editor !== undefined && !spec.editorOption) throw usageError(`'${command}' has no --editor option.`);
  const args = {};
  for (const [i, slot] of spec.positionals.entries()) {
    const key = slot.replace(/[.*]+$/, "");
    if (slot.endsWith("...") || slot.endsWith("*")) {
      args[key] = rest.slice(i);
      if (slot.endsWith("...") && !args[key].length) throw usageError(`'${command}' needs <${key}>.`);
    } else {
      if (rest[i] === undefined) throw usageError(`'${command}' needs <${key}>.`);
      args[key] = rest[i];
    }
  }
  const last = spec.positionals.at(-1);
  if (!/[.*]$/.test(last) && rest.length > spec.positionals.length) {
    throw usageError(`Too many arguments for '${command}': ${rest.slice(spec.positionals.length).join(" ")}.`);
  }
  if (spec.editorOption) args.editor = values.editor;
  if (spec.limit) {
    if (values.limit !== undefined && !/^[1-9]\d*$/.test(values.limit)) {
      throw usageError(`--limit must be a positive whole number, not '${values.limit}'.`);
    }
    args.limit = values.limit === undefined ? spec.limit : Number(values.limit);
  }
  return { run: spec.run, args };
}

async function main() {
  try {
    const parsed = parse(process.argv.slice(2));
    if (!parsed) {
      console.log(USAGE);
      return;
    }
    await parsed.run(parsed.args);
  } catch (e) {
    if (!(e instanceof Failure)) throw e;
    process.stderr.write(e.message + "\n");
    process.exitCode = e.exitCode;
  }
}

// Node 22.21-22.x and 24.0-24.13 send fetch through HTTPS_PROXY only if NODE_USE_ENV_PROXY is set at
// startup, and agent sandboxes reach the network only through such a proxy. Older Node and Node 23
// ignore the variable, and the restarted run cannot restart again because the variable is now set.
if (proxyFromEnv() && typeof http.setGlobalProxyFromEnv !== "function" && !process.env.NODE_USE_ENV_PROXY) {
  const quiet = envProxySupported() ? ["--disable-warning=UNDICI-EHPA"] : [];
  const child = spawnSync(process.execPath, [...process.execArgv, ...quiet, ...process.argv.slice(1)], {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1" },
  });
  if (child.error) throw child.error;
  process.exitCode = child.status ?? 1;
} else {
  await main();
}
