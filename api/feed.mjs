import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { configured, redis } from "../lib/redis.mjs";
import { clean, hasLink, isProfane, isReservedName } from "../lib/moderation.mjs";

const PAGE = 20, MAX_REPLIES = 100, REPORTS_TO_HIDE = 3, MAX_STRIKES = 5;
const ID = /^[0-9a-f-]{36}$/;
const sha = (s) => createHash("sha256").update(s).digest("hex");

class Fail extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });

const visitor = (req) => {
  const found = /(?:^|;\s*)au_id=([0-9a-f-]{36})(?:;|$)/.exec(req.headers.get("cookie") || "")?.[1];
  const id = found || randomUUID();
  const secure = new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https" ? "; Secure" : "";
  return { me: sha(id).slice(0, 32), headers: found ? {} : { "set-cookie": `au_id=${id}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}` } };
};
// Only a salted hash of the address is kept, and it expires with the limit.
const address = (req) => sha(`${process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN}|${req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local"}`).slice(0, 32);

async function limit(key, max, seconds) {
  const [, n] = await redis([["SET", key, 0, "EX", seconds, "NX"], ["INCR", key]]);
  if (n > max) throw new Fail(429, "That's a lot in a short time. Please try again later.");
}

async function owner(req, ip) {
  const given = req.headers.get("x-owner-key"), key = process.env.FEED_ADMIN_KEY;
  if (!given) return false;
  if (key && timingSafeEqual(Buffer.from(sha(given)), Buffer.from(sha(key)))) return true;
  await limit(`feed:keytry:${ip}`, 10, 3600);
  throw new Fail(403, "That owner key isn't right.");
}

async function load(ids, me, isOwner) {
  const rows = await redis(ids.flatMap((id) => [
    ["HGETALL", `feed:post:${id}`], ["SCARD", `feed:likes:${id}`], ["SISMEMBER", `feed:likes:${id}`, me], ["ZRANGE", `feed:replies:${id}`, 0, MAX_REPLIES - 1],
  ]));
  return ids.flatMap((id, i) => {
    const [flat, likes, liked, replies] = rows.slice(i * 4, i * 4 + 4);
    if (!flat?.length) return [];
    const p = {};
    for (let j = 0; j < flat.length; j += 2) p[flat[j]] = flat[j + 1];
    if (p.hidden === "1" && !isOwner) return [];
    return [{ id, name: p.name, text: p.text, ts: Number(p.ts), owner: p.owner === "1", hidden: p.hidden === "1", mine: p.by === me, likes, liked: liked === 1, replies }];
  });
}

const guard = (fn) => async (req) => {
  try {
    if (!configured()) throw new Fail(503, "The feed isn't connected yet.");
    return await fn(req);
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
};

export const GET = guard(async (req) => {
  const { me, headers } = visitor(req);
  const isOwner = await owner(req, address(req));
  const before = Number(new URL(req.url).searchParams.get("before")) || 0;
  const [ids] = await redis([["ZRANGE", "feed:timeline", before ? `(${before}` : "+inf", "-inf", "BYSCORE", "REV", "LIMIT", 0, PAGE + 1]]);
  const page = ids.slice(0, PAGE);
  const posts = await load(page, me, isOwner);
  const replies = new Map((await load(posts.flatMap((p) => p.replies), me, isOwner)).map((r) => [r.id, r]));
  for (const p of posts) p.replies = p.replies.map((id) => replies.get(id)).filter(Boolean);
  // The cursor comes from the last stored post, even if that one is hidden.
  const next = ids.length > PAGE ? Number((await redis([["ZSCORE", "feed:timeline", page.at(-1)]]))[0]) : null;
  return json({ posts, next, owner: isOwner }, 200, headers);
});

export const POST = guard(async (req) => {
  const origin = req.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== (req.headers.get("x-forwarded-host") || req.headers.get("host"))) throw new Fail(403, "Please post from the feed page.");
  if (!req.headers.get("content-type")?.startsWith("application/json")) throw new Fail(415, "Expected JSON.");
  const raw = await req.text();
  if (raw.length > 8000) throw new Fail(413, "That's too long.");
  let body;
  try { body = JSON.parse(raw); } catch { throw new Fail(400, "Invalid request."); }
  if (!body || typeof body !== "object") throw new Fail(400, "Invalid request.");

  const { me, headers } = visitor(req);
  const ip = address(req), isOwner = await owner(req, ip);

  if (body.action === "post") {
    const name = isOwner ? "Anil Unni" : clean(body.name), text = clean(body.text, true), parent = body.parent ?? "";
    if ([...name].length < 2 || [...name].length > 30) throw new Fail(400, "Use a name between 2 and 30 characters.");
    if (!text) throw new Fail(400, "Write something first.");
    if ([...text].length > 280) throw new Fail(400, "Keep it to 280 characters.");
    if (parent && !ID.test(parent)) throw new Fail(400, "Invalid request.");
    if (!isOwner) {
      const [strikes] = await redis([["GET", `feed:strikes:${ip}`]]);
      if (Number(strikes) >= MAX_STRIKES) throw new Fail(429, "Posting is paused for you for an hour after repeated blocked messages.");
      if (isReservedName(name)) throw new Fail(422, "That name is reserved. Please pick another.");
      const badName = isProfane(name);
      if (badName || isProfane(text) || isProfane(`${name} ${text}`)) {
        const key = `feed:strikes:${ip}`;
        await redis([["SET", key, 0, "EX", 3600, "NX"], ["INCR", key]]);
        throw new Fail(422, badName ? "Please choose a different name. That one isn't allowed here." : "This wasn't posted because it contains abusive language. Please reword it.");
      }
      if (hasLink(text) || hasLink(name)) throw new Fail(422, "Links aren't allowed here, to keep spam out.");
      await limit(`feed:rate:post:${ip}`, 5, 600);
      const [fresh] = await redis([["SET", `feed:dupe:${ip}:${sha(text.toLowerCase()).slice(0, 24)}`, 1, "EX", 3600, "NX"]]);
      if (!fresh) throw new Fail(409, "You've already posted that.");
    }
    if (parent) {
      const [[top, hidden], count] = await redis([["HMGET", `feed:post:${parent}`, "parent", "hidden"], ["ZCARD", `feed:replies:${parent}`]]);
      if (top !== "" || hidden === "1") throw new Fail(404, "That post is no longer here.");
      if (count >= MAX_REPLIES) throw new Fail(409, "This thread is full.");
    }
    const id = randomUUID(), ts = Date.now();
    await redis([
      ["HSET", `feed:post:${id}`, "name", name, "text", text, "ts", ts, "by", me, "parent", parent, "owner", isOwner ? "1" : "0"],
      ["ZADD", parent ? `feed:replies:${parent}` : "feed:timeline", ts, id],
    ]);
    return json({ post: { id, name, text, ts, owner: isOwner, hidden: false, mine: true, likes: 0, liked: false, replies: [] } }, 201, headers);
  }

  if (!ID.test(body.id ?? "")) throw new Fail(400, "Invalid request.");
  const key = `feed:post:${body.id}`;
  const [[by, parent, hidden, byOwner]] = await redis([["HMGET", key, "by", "parent", "hidden", "owner"]]);
  if (by == null || (hidden === "1" && !isOwner)) throw new Fail(404, "That post is no longer here.");

  if (body.action === "like") {
    await limit(`feed:rate:like:${ip}`, 60, 60);
    const likes = `feed:likes:${body.id}`;
    const [, n] = await redis([[body.on ? "SADD" : "SREM", likes, me], ["SCARD", likes]]);
    return json({ likes: n, liked: Boolean(body.on) }, 200, headers);
  }
  if (body.action === "report") {
    if (byOwner === "1") return json({ ok: true }, 200, headers);
    await limit(`feed:rate:report:${ip}`, 10, 3600);
    // Counted per address, so one person can't hide a post alone.
    const [, n, cleared] = await redis([["SADD", `feed:reports:${body.id}`, ip], ["SCARD", `feed:reports:${body.id}`], ["HGET", key, "cleared"]]);
    if (n >= REPORTS_TO_HIDE && cleared !== "1") await redis([["HSET", key, "hidden", "1"]]);
    return json({ ok: true }, 200, headers);
  }
  if (body.action === "restore" && isOwner) {
    await redis([["HSET", key, "hidden", "0", "cleared", "1"]]);
    return json({ ok: true }, 200, headers);
  }
  if (body.action === "delete") {
    if (by !== me && !isOwner) throw new Fail(403, "You can only delete your own posts.");
    const [replies] = await redis([["ZRANGE", `feed:replies:${body.id}`, 0, -1]]);
    await redis([
      ["ZREM", parent ? `feed:replies:${parent}` : "feed:timeline", body.id],
      ["DEL", `feed:replies:${body.id}`, ...[body.id, ...replies].flatMap((i) => [`feed:post:${i}`, `feed:likes:${i}`, `feed:reports:${i}`])],
    ]);
    return json({ ok: true }, 200, headers);
  }
  throw new Fail(400, "Invalid request.");
});
