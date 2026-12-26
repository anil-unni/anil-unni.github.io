import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startFakeRedis } from "./fake-redis.mjs";
import { GET, POST } from "../api/feed.mjs";

let server;
before(async () => { server = await startFakeRedis(); process.env.FEED_ADMIN_KEY = "k"; });
after(() => { server.close(); server.closeAllConnections(); });

const person = (ip, extra = {}) => {
  let cookie = "";
  const call = async (fn, path, init = {}) => {
    const r = await fn(new Request(`http://localhost/api/feed${path}`, { ...init, headers: { host: "localhost", origin: "http://localhost", "content-type": "application/json", "x-real-ip": ip, cookie, ...extra, ...init.headers } }));
    cookie = r.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return { status: r.status, ...(await r.json()) };
  };
  return { send: (b, headers) => call(POST, "", { method: "POST", body: JSON.stringify(b), headers }), list: (q = "") => call(GET, q) };
};
const post = (text, more) => ({ action: "post", name: "Visitor", text, ...more });

test("post, reply, like, delete", async () => {
  const a = person("1"), b = person("2");
  const p = await a.send(post("Hello there"));
  assert.equal(p.status, 201);
  const id = p.post.id;
  const r = await b.send(post("Hi back", { parent: id }));
  assert.equal(r.status, 201);
  assert.equal((await a.send(post("nested", { parent: r.post.id }))).status, 404);
  await b.send({ action: "like", id, on: true });
  assert.equal((await b.send({ action: "like", id, on: true })).likes, 1);
  const seen = (await b.list()).posts[0];
  assert.deepEqual([seen.likes, seen.liked, seen.mine, seen.replies.length], [1, true, false, 1]);
  assert.ok(!("by" in seen));
  assert.equal((await b.send({ action: "delete", id })).status, 403);
  assert.equal((await a.send({ action: "delete", id })).status, 200);
  assert.equal((await b.list()).posts.length, 0);
});

test("abuse is refused, then posting is paused", async () => {
  const a = person("3");
  assert.equal((await a.send(post("hello", { name: "fucker" }))).status, 422);
  for (let i = 0; i < 4; i++) assert.equal((await a.send(post("madarchod"))).status, 422);
  assert.equal((await a.send(post("a polite note"))).status, 429);
  assert.equal((await a.list()).posts.length, 0);
});

test("limits, duplicates, links, names, origin", async () => {
  const a = person("4");
  assert.equal((await a.send(post("see spam.com"))).status, 422);
  assert.equal((await a.send(post("hi", { name: "Anil Unni" }))).status, 422);
  assert.equal((await a.send(post("x".repeat(281)))).status, 400);
  assert.equal((await a.send(post("hi"), { origin: "https://evil.test" })).status, 403);
  assert.equal((await a.send(post("same"))).status, 201);
  assert.equal((await a.send(post("same"))).status, 409);
  for (let i = 0; i < 3; i++) assert.equal((await a.send(post(`note ${i}`))).status, 201);
  assert.equal((await a.send(post("one more"))).status, 429);
});

test("three reports hide a post; the owner can restore it", async () => {
  const id = (await person("5").send(post("borderline"))).post.id;
  for (const ip of ["6", "6", "7"]) await person(ip).send({ action: "report", id });
  const has = async (who) => (await who.list()).posts.some((p) => p.id === id);
  assert.ok(await has(person("9")));
  await person("8").send({ action: "report", id });
  assert.ok(!(await has(person("9"))));
  const boss = person("10", { "x-owner-key": "k" });
  assert.ok(await has(boss));
  assert.equal((await boss.send({ action: "restore", id })).status, 200);
  assert.ok(await has(person("9")));
  assert.equal((await person("11", { "x-owner-key": "bad" }).list()).status, 403);
});

test("paging returns every post once", async () => {
  const boss = person("12", { "x-owner-key": "k" });
  for (let i = 0; i < 25; i++) { await boss.send(post(`update ${i}`)); await new Promise((r) => setTimeout(r, 2)); }
  const ids = []; let next = "";
  do { const p = await boss.list(next && `?before=${next}`); ids.push(...p.posts.map((x) => x.id)); next = p.next; } while (next);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 25);
});
