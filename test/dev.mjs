// Local preview: npm run dev. Posts live in memory and vanish on exit.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { startFakeRedis } from "./fake-redis.mjs";

await startFakeRedis();
process.env.FEED_ADMIN_KEY ||= "local-owner";
const api = await import("../api/feed.mjs");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".xml": "text/xml", ".txt": "text/plain" };
const PUBLIC = /^\/(?:[\w-]+\.(?:html|txt|xml)|assets\/[\w.-]+)$/;
const port = Number(process.env.PORT) || 4173;

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === "/api/feed") {
    let raw = ""; for await (const c of req) raw += c;
    const r = await (req.method === "POST" ? api.POST : api.GET)(new Request(url, { method: req.method, headers: req.headers, body: req.method === "POST" ? raw : undefined }));
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
    return;
  }
  const path = url.pathname === "/" ? "/index.html" : url.pathname;
  try {
    if (!PUBLIC.test(path)) throw 0;
    const data = await readFile(resolve("." + path.replaceAll("/", sep)));
    res.writeHead(200, { "content-type": `${TYPES[extname(path)]}; charset=utf-8` }).end(data);
  } catch { res.writeHead(404).end("Not found"); }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}/feed.html`));
