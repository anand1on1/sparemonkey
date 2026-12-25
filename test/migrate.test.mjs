import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import initSqlJs from "sql.js";
import { ShopDB } from "../worker/shop-store.mjs";
export function localStorageForTest() {
  const connection = new DatabaseSync(":memory:");
  return {
    sql: { exec: (q, ...args) => connection.prepare(q).all(...args) },
    transactionSync(fn) {
      connection.exec("BEGIN");
      try {
        const value = fn();
        connection.exec("COMMIT");
        return value;
      } catch (e) {
        connection.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
export async function stage(buf) {
  const index = buf.indexOf(10),
    meta = buf.subarray(0, index).toString();
  const shop = new ShopDB(localStorageForTest());
  const { gen } = await shop.start(meta);
  assert.throws(() => shop.seal(gen));
  assert.throws(() => shop.find(gen, { q: "test" }));
  let pos = index + 1;
  for (const [n, [len]] of JSON.parse(meta).chunks.entries()) {
    const text = buf.subarray(pos, pos + len).toString();
    if (n === 0)
      await assert.rejects(shop.stage({ gen, n, text: "!" + text.slice(1) }));
    await shop.stage({ gen, n, text });
    pos += len;
  }
  assert.equal(pos, buf.length);
  assert.ok(shop.seal(gen).verified);
  assert.deepEqual(
    (await shop.start(meta)).received.length,
    JSON.parse(meta).chunks.length,
  );
  return { gen, shop };
}
test("Private conversion omits staff secrets and sessions and validates each block", async () => {
  const sql = await initSqlJs();
  const db = new sql.Database();
  const fields =
    "id,b,pn,name,cat,mrp,cost,vehicle,code,extra,moq,source,other";
  db.run(
    "CREATE TABLE config(id,rev,data,pass,activation,indexing); INSERT INTO config VALUES(1,2,'{}','omit-this','omit-that',0); CREATE TABLE sessions(id,expires); INSERT INTO sessions VALUES('omit-that',1); CREATE TABLE prices(batch,pn,mrp,cost); CREATE TABLE tickets(id,buyer,created,data); CREATE TABLE shoppers(id,rev,data,updated); CREATE TABLE changes(" +
      fields +
      ",batch,hidden); CREATE TABLE active(" +
      fields +
      ",hidden); CREATE TABLE sb_journal(slug,kind,visible,day,updated,story); INSERT INTO tickets VALUES('a','b',0,'{}');",
  );
  const pack = runInNewContext(
    readFileSync("client/pack-live.js", "utf8") + "\npackLive",
    { Blob, TextDecoder, TextEncoder, crypto },
  );
  const buf = Buffer.from(
    await (await pack(new Blob([db.export()]), sql)).arrayBuffer(),
  );
  assert.ok(!buf.includes("omit-"));
  const { shop, gen } = await stage(buf);
  assert.equal(shop.status()[0].counts.tickets, 1);
  assert.deepEqual(shop.record(gen, "config/0"), [[1, 2, "{}", 0]]);
  assert.equal(shop.status()[0].ready, true);
  db.run("CREATE TABLE unknown_business_table(id)");
  await assert.rejects(pack(new Blob([db.export()]), sql));
  db.close();
});
import { Commerce } from "../worker/commerce.mjs";
test("Only staff can view supplier settings and mutate the catalogue", () => {
  const shop = new ShopDB(localStorageForTest());
  shop.status = () => [
    { ready: true, kind: "base", gen: "base" },
    {
      ready: true,
      kind: "live",
      gen: "live",
      counts: { prices: 0, changes: 0, active: 0, shoppers: 0, tickets: 0 },
    },
  ];
  shop.record = (_, k) =>
    k === "config/0"
      ? [[1, 3, JSON.stringify({ vendors: [{ name: "test supplier" }] })]]
      : k === "catalogue/summary"
        ? { starts: [] }
        : { links: [] };
  const store = new Commerce(shop);
  const state = (user, admin = false) =>
    store.execute({ method: "GET", user, admin, payload: { op: "state" } });
  const change = (op, data, version) =>
    store.execute({
      method: "POST",
      user: "a",
      client: "test",
      payload: { op, data, version },
    });
  const s = state("a");
  assert.ok(!s.db.manager && !s.db.vendors && !s.review);
  assert.equal(state("", true).db.vendors[0].name, "test supplier");
  assert.throws(() => change("discount", {}, s.v), { status: 403 });
  const res = change("region", { region: "Bihar" }, s.v);
  assert.equal(res.db.region, "Bihar");
  assert.throws(() => change("region", { region: "Delhi" }, s.v), {
    status: 409,
  });
  assert.equal(state("a").db.region, "Bihar");
  assert.notEqual(state("b").db.region, "Bihar");
});
