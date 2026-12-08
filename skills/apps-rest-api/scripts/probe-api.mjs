#!/usr/bin/env node
import path from "node:path";
import { pathToFileURL } from "node:url";

export function portalOrigin(value) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      url.search || url.hash || url.pathname !== "/") throw new Error("Supply a portal origin without credentials, path, query or fragment");
  return url.origin;
}

export async function probe(origin, request = fetch) {
  const result = [];
  for (const route of ["/api/2.0/settings/version/build", "/api/2.0/capabilities", "/.well-known/openid-configuration", "/api/2.0"]) {
    try {
      const res = await request(origin + route, {
        method: "GET", credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(6000),
        headers: { Accept: "application/json" }
      });
      const row = { route, status: res.status };
      if (res.ok && res.headers.get("content-type")?.includes("json") && route !== "/api/2.0") {
        const data = await res.json();
        if (route.endsWith("/build")) row.docSpace = data?.response?.docSpace ?? null;
        if (route.endsWith("/capabilities")) {
          const flags = ["ldapEnabled", "oauthEnabled", "identityServerEnabled"];
          row.capabilities = Object.fromEntries(flags
            .filter(key => typeof data?.response?.[key] === "boolean")
            .map(key => [key, data.response[key]]));
        }
        if (route.startsWith("/.well-known")) row.oauthDiscovery = typeof data?.token_endpoint === "string";
      } else {
        await res.body?.cancel();
      }
      result.push(row);
    } catch (error) {
      result.push({ route, error: error.message });
    }
  }
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 3) throw new Error("Usage: probe-api.mjs <portal-origin>");
    const rows = await probe(portalOrigin(process.argv[2]));
    console.log(JSON.stringify(rows, null, 2));
    if (rows.every(row => row.error)) process.exitCode = 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
