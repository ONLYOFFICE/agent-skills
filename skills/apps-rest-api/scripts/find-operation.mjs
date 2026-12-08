#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const indexUrl = "https://api.onlyoffice.com/docspace/api-backend/llms.txt";
const reference = new URL("usage-api/", indexUrl).href;
// Older documentation builds omit SDK examples. This table follows the pinned clients.
const classes = JSON.parse(await readFile(new URL("./sdk-classes.json", import.meta.url), "utf8"));
const verbs = "GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS";

function pageUrl(href, base) {
  try {
    const url = new URL(href, base);
    if (url.href.startsWith(reference) && /^[/\w.-]+\.md$/.test(url.pathname)
        && !url.search && !url.hash && !url.pathname.includes("/models/")) return url.href;
  } catch { /* Skip malformed index entries. */ }
}

export function parseIndex(markdown) {
  const entries = [];
  for (const match of markdown.matchAll(/^\s*[-*] \[([^\]]+)\]\(([^)]+)\)(.*)$/gm)) {
    const url = pageUrl(match[2], indexUrl);
    if (url) entries.push({ title: match[1], url, summary: match[3].trim() });
  }
  return entries;
}

export function parseTable(markdown, base) {
  const entries = [];
  const row = new RegExp("^\\|\\s*\\[\\*\\*(\\w+)\\*\\*\\]\\(([^)]+)\\)\\s*\\|\\s*\\*\\*(" + verbs + ")\\*\\*\\s+(/[^\\s|]+)\\s*\\|([^|]*)", "gm");
  for (const [, id, href, method, route, title] of markdown.matchAll(row)) {
    const url = pageUrl(href, base);
    if (url) entries.push({ title: title.trim(), url, summary: id + " " + method + " " + route.replaceAll("\\", "") });
  }
  return entries;
}

export function parsePage(markdown, url) {
  const id = markdown.match(/^#\s+(\w+)\s*$/m)?.[1];
  const route = markdown.match(new RegExp("^`(" + verbs + ") (/[^`\\s]+)`\\s*$", "m"));
  if (!id || !route) return null;
  const sdk = {};
  for (const [, language, code] of markdown.matchAll(/^```(typescript|ts|python|py|csharp|cs)[^\n]*\n([\s\S]*?)^```/gm)) {
    const cls = code.match(/(?:new\s+|=\s*)([A-Za-z]\w*Api)\(/)?.[1];
    const method = code.match(/\bapi\.(\w+)\(/)?.[1];
    if (cls && method) sdk[({ ts: "typescript", py: "python", cs: "csharp" })[language] ?? language] = cls + "." + method;
  }
  const group = url?.slice(reference.length).split("/").slice(0, -1).join("/");
  const owners = classes[group];
  if (owners) {
    const methods = {
      typescript: id,
      python: id.replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2").replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase(),
      csharp: id[0].toUpperCase() + id.slice(1) + "Async"
    };
    for (const [language, method] of Object.entries(methods)) {
      const cls = typeof owners === "string" ? owners : owners[language];
      sdk[language] ??= cls + "." + method + " (pinned SDK naming)";
    }
  }
  return { id, method: route[1], path: route[2], sdk };
}

function words(s) {
  return s.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

export function candidates(entries, query) {
  const terms = words(query);
  if (!terms.length) return [];
  const queryRoute = query.trim().match(/^(?:(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+)?(\/\S+)$/i);
  const hits = [];
  for (const entry of entries) {
    const slug = entry.url.slice(reference.length, -3);
    const title = words(entry.title);
    const name = words(slug.split("/").at(-1));
    const searchable = [...title, ...words(slug), ...words(entry.summary)];
    let score;
    if (queryRoute) {
      const route = entry.summary.match(/\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\/\S+)/i);
      if (!route || (queryRoute[1] && route[1].toUpperCase() !== queryRoute[1].toUpperCase())
          || route[2].toLowerCase() !== queryRoute[2].toLowerCase()) continue;
      score = 1;
    } else {
      if (!terms.every(term => searchable.includes(term))) continue;
      score = terms.filter(term => name.includes(term) || title.includes(term)).length;
      if (name.join(" ") === terms.join(" ")) score += 100;
      score += 1 / searchable.length;
    }
    hits.push({ entry, score });
  }
  return hits.sort((a, b) => b.score - a.score).map(hit => hit.entry);
}

export async function searchIndex(query, read) {
  const entries = parseIndex(await read(indexUrl));
  if (!entries.length) throw new Error("No REST reference links in the index. Try --spec-dir.");
  let pool = entries;
  const routeQuery = /(?:^|\s)(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)(?:\s|$)|\//i.test(query);
  if (routeQuery && !entries.some(x => /\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \//.test(x.summary))) {
    // The site index can omit the HTTP declaration. Section tables carry it.
    pool = [];
    const sections = entries.filter(x => {
      const [tag, page, ...rest] = x.url.slice(reference.length).split("/");
      return page === undefined || (!rest.length && page === tag + ".md");
    });
    for (const url of new Set(sections.map(x => x.url))) pool.push(...parseTable(await read(url), url));
  }
  return candidates(pool, query);
}

async function main(args) {
  let directory;
  if (args[0] === "--spec-dir") {
    args.shift();
    directory = args.shift();
    if (!directory) throw new Error("--spec-dir needs a spec checkout");
  }
  const query = args.join(" ").trim();
  if (!query) throw new Error('Usage: find-operation.mjs [--spec-dir CHECKOUT] "create room"');
  async function read(url) {
    if (directory) {
      const file = url === indexUrl ? "llms.txt" : new URL(url).pathname.slice(1);
      return readFile(path.join(directory, "static", file), "utf8");
    }
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(url + " returned HTTP " + response.status);
    const body = await response.text();
    if (/^\s*<(?:!doctype html|html)\b/i.test(body)) throw new Error(url + " returned HTML");
    return body;
  }
  let shown = 0;
  for (const entry of await searchIndex(query, read)) {
    const op = parsePage(await read(entry.url), entry.url);
    if (!op) continue;
    console.log(op.method + " " + op.path + "  " + op.id + "\n" + entry.url);
    for (const lang of ["typescript", "python", "csharp"]) console.log("  " + lang + "  " + (op.sdk[lang] ?? "see installed client (no call in page example)"));
    if (++shown === 5) break;
  }
  if (!shown) throw new Error("No matching operation. Try a resource, an operationId, or --spec-dir.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
