// In-memory stand-in for the few Upstash commands the feed uses. Local testing only.
import { createServer } from "node:http";

export function startFakeRedis() {
  const db = new Map(), exp = new Map();
  const get = (k, make) => {
    if (exp.get(k) <= Date.now()) { db.delete(k); exp.delete(k); }
    if (!db.has(k) && make) db.set(k, make());
    return db.get(k);
  };
  const sorted = (k) => [...(get(k) ?? new Map())].sort((a, b) => a[1] - b[1]);
  const run = ([cmd, k, ...a]) => {
    switch (cmd) {
      case "SET": if (a.includes("NX") && get(k) !== undefined) return null; db.set(k, String(a[0])); if (a[1] === "EX") exp.set(k, Date.now() + a[2] * 1000); return "OK";
      case "GET": return get(k) ?? null;
      case "INCR": { const n = Number(get(k) ?? 0) + 1; db.set(k, String(n)); return n; }
      case "HSET": { const h = get(k, () => new Map()); for (let i = 0; i < a.length; i += 2) h.set(a[i], String(a[i + 1])); return a.length / 2; }
      case "HGET": return get(k)?.get(a[0]) ?? null;
      case "HMGET": return a.map((f) => get(k)?.get(f) ?? null);
      case "HGETALL": return [...(get(k) ?? [])].flat();
      case "SADD": { const s = get(k, () => new Set()), had = s.has(a[0]); s.add(a[0]); return had ? 0 : 1; }
      case "SREM": return get(k)?.delete(a[0]) ? 1 : 0;
      case "SCARD": case "ZCARD": return get(k)?.size ?? 0;
      case "SISMEMBER": return get(k)?.has(a[0]) ? 1 : 0;
      case "ZADD": get(k, () => new Map()).set(a[1], Number(a[0])); return 1;
      case "ZREM": return get(k)?.delete(a[0]) ? 1 : 0;
      case "ZSCORE": return String(get(k)?.get(a[0]));
      case "ZRANGE":
        if (a.includes("BYSCORE")) {
          const max = a[0] === "+inf" ? Infinity : Number(String(a[0]).replace("(", ""));
          return sorted(k).filter(([, s]) => s < max).reverse().slice(0, a.at(-1)).map(([m]) => m);
        }
        return sorted(k).slice(a[0], a[1] === -1 ? undefined : a[1] + 1).map(([m]) => m);
      case "DEL": return [k, ...a].filter((x) => db.delete(x)).length;
      default: throw new Error(`Unsupported ${cmd}`);
    }
  };
  const server = createServer(async (req, res) => {
    let raw = ""; for await (const c of req) raw += c;
    res.end(JSON.stringify(JSON.parse(raw).map((c) => { try { return { result: run(c) }; } catch (e) { return { error: e.message }; } })));
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => {
    process.env.KV_REST_API_URL = `http://127.0.0.1:${server.address().port}`;
    process.env.KV_REST_API_TOKEN = "local";
    ok(server);
  }));
}
