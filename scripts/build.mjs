// Copies only the public site files, so source and config are never served.
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";

rmSync("public", { recursive: true, force: true });
mkdirSync("public");
const files = readdirSync(".").filter((f) => f.endsWith(".html"));
for (const f of [...files, "assets", "robots.txt", "sitemap.xml"]) cpSync(f, `public/${f}`, { recursive: true });
