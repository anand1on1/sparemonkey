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

import { plan, suggest } from "../client/shop/app/import-plan.js";
import { refKey } from "../client/shop/lib/common.js";
function testShop() {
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
      ? [[1, 1, "{}"]]
      : k === "catalogue/summary"
        ? { starts: [], brands: {}, vehicles: {} }
        : { links: [] };
  const c = new Commerce(shop);
  const get = (payload, admin = false) =>
    c.execute({ method: "GET", payload, admin, user: admin ? "" : "demo" });
  const edit = (op, data) =>
    c.execute({
      method: "POST",
      user: "",
      admin: true,
      payload: { op, data, version: get({ op: "version" }, true).v },
    });
  return { get, edit, exchange: c.exchange };
}
test("Import previews retain zeros and separate ambiguous rates from valid prices", () => {
  const providers = ["Tata Motors", "WABCO"];
  const lines = [
    ["Tata Part No", "WABCO PN", "Knorr Bremse PN"],
    ["0011", "0012", "00013"],
  ];
  const mapping = suggest("refs", lines[0], ["pn", "", ""], providers);
  const links = plan({
    kind: "refs",
    head: 0,
    lines,
    providers,
    ...mapping,
    alt: mapping.map.altGuess,
  });
  assert.deepEqual(
    links.rows.map((r) => [r[0], r[1], r[2], r[5]]),
    [
      ["WABCO", "0011", "0012", "T"],
      ["Knorr Bremse", "0011", "00013", "T"],
    ],
  );
  const prices = plan({
    kind: "prices",
    head: -1,
    lines: [
      ["001", "100"],
      ["001", "120"],
      ["002", "₹1,20,000"],
      ["003", "N/A"],
    ],
    providers,
    brand: "Tata Motors",
    map: { pn: 0, mrp: 1 },
  });
  assert.equal(prices.skipped, 3);
  assert.equal(prices.rows[0].pn, "002");
  assert.equal(prices.rows[0].mrp, 120000);
});
test("Brands keep separate private rates and only reviewed alternate numbers go public", () => {
  const { get, edit } = testShop();
  const pn = "00321",
    one = (b) => ({ op: "one", id: b + "~" + pn });
  edit("upload", {
    kind: "models",
    rows: ["Eicher", "T"].map((b) => ({
      b,
      pn,
      name: "Alternator",
      vehicle: "Test model",
    })),
  });
  const batch = edit("priceList", {
    rows: [
      { b: "Eicher", pn, mrp: 450, cost: 310 },
      { b: "Tata Motors", pn, mrp: 510, cost: 330 },
    ],
  }).db.imports[0];
  assert.equal(get(one("Eicher")).item.mrp, 450);
  assert.equal(get(one("T"), true).item.cost, 330);
  assert.equal(get(one("T")).item.cost, undefined);
  edit("priceList", {
    effective: "2099-02-03",
    rows: [{ b: "Eicher", pn, mrp: 890 }],
  });
  assert.equal(get(one("Eicher")).item.mrp, 450);
  const row = ["WABCO", pn, "A200", 1, "Sheet", "Eicher"];
  assert.equal(edit("references", { rows: [row] }).review.links.length, 1);
  assert.deepEqual(get(one("Eicher")).item.links, []);
  edit("decision", { key: refKey(row), value: "Approved" });
  assert.deepEqual(get(one("Eicher")).item.links, [{ b: "WABCO", pn: "A200" }]);
  assert.deepEqual(get(one("T")).item.links, []);
  edit("toggle", { id: batch.id });
  assert.equal(get(one("Eicher")).item.mrp, 0);
});
test("Vendor sign-in, approval, account isolation, access revocation and brand display", async () => {
  const { get, exchange: x } = testShop();
  const action = (op, data, session = "", admin = false) =>
    x.handle({
      method: "POST",
      admin,
      session,
      body: { op, data },
      client: "test",
    });
  const account = (session) =>
    x.handle({ method: "GET", session, query: { op: "account" } });
  const email = "garage@example.test";
  const a = await action("register", {
    email,
    business: "Example Garage",
    contact: "Example",
    mobile: "9000000000",
    state: "Bihar",
    city: "Patna",
  });
  const { me } = await account(a.sessionId);
  assert.equal(me.status, "Pending");
  assert.equal((await account("")).me, null);
  await assert.rejects(
    action("vendor", { id: me.id, status: "Approved" }, a.sessionId),
  );
  await action("vendor", { id: me.id, status: "Approved" }, "", true);
  assert.equal((await account(a.sessionId)).me.status, "Approved");
  await action("reset", { id: me.id }, "", true);
  assert.equal((await account(a.sessionId)).me, null);
  await assert.rejects(action("login", { email, key: a.accessKey }));
  assert.ok(!get({ op: "brands" }).list.some((x) => x.b === "W"));
  await action("style", { brand: "W", priority: 7, hidden: false }, "", true);
  assert.equal(get({ op: "brands" }).list[0].b, "W");
  await action("style", { brand: "W", hidden: true }, "", true);
  assert.ok(!get({ op: "brands" }).list.some((x) => x.b === "W"));
  await action("style", { brand: "Bosch", hidden: true }, "", true);
  assert.ok(!get({ op: "brands" }).list.some((x) => x.b === "Bosch"));
  assert.ok(get({ op: "brands" }, true).list.some((x) => x.b === "Bosch"));
});

import { prepare } from "../client/shop/lib/directory.js";
test("Prepared public directory stages privately, seals, searches and rolls back", () => {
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
  shop.record = (_, key) =>
    key === "config/0"
      ? [[1, 1, "{}"]]
      : key === "catalogue/summary"
        ? { starts: [], size: 64, brands: {}, vehicles: {} }
        : { links: [] };
  const store = new Commerce(shop);
  const read = (payload) => store.execute({ method: "GET", payload });
  const post = (op, data, admin = true) =>
    store.execute({
      method: "POST",
      admin,
      user: admin ? "" : "public",
      client: "test",
      payload: { op, data, version: read({ op: "version" }).v },
    });
  const row = [
    "SKF",
    "00-FAKE/#1",
    "Test bearing",
    "Sample vehicle",
    "2020",
    101,
    0,
    0,
    ["FAKE99"],
  ];
  assert.throws(() => prepare({ format: "SpareBucket/1", rows: [row, row] }));
  const { batches, total, priced } = prepare({
    format: "SpareBucket/1",
    rows: [row, ["Bosch", "000FAKE", "Test filter", "", "", 0, 100, 150, []]],
  });
  const upload = { gen: crypto.randomUUID(), total, priced };
  const block = { ...upload, entries: batches[0] };
  assert.throws(() => post("stageDirectory", block, false), { status: 403 });
  assert.throws(() => post("publishDirectory", upload));
  post("stageDirectory", block);
  const single = { op: "one", id: "SKF~00-FAKE/#1" };
  assert.equal(read(single).item, null);
  const { db, review } = post("publishDirectory", upload);
  assert.equal(review.catalogueTotal, 2);
  assert.throws(() => post("stageDirectory", block));
  assert.throws(() => post("publishDirectory", upload));
  assert.equal(read({ op: "brands" }).counts.SKF, 1);
  for (const q of [
    "00FAKE1",
    "SKF 00-FAKE/#1",
    "FAKE99",
    "bearing",
    "sample vehicle",
  ]) {
    const [p] = read({ q, brand: "SKF" }).list;
    assert.equal(p.pn, row[1]);
    assert.equal(p.mrp, 101);
    assert(!("cost" in p || "refs" in p));
  }
  const model = { brand: "SKF", vehicle: "Sample vehicle" };
  assert.equal(read(model).list.length, 1);
  assert.equal(read({ ...model, fit: "listed" }).list.length, 0);
  const [filter] = read({ q: "Bosch" }).list;
  assert.equal(filter.priceHigh, 150);
  assert.equal(filter.listPrice, 100);
  assert.equal(read({ op: "map", page: 1 }).ids.length, 2);
  const disabled = post("toggle", { id: db.imports[0].id });
  assert.equal(disabled.review.catalogueTotal, 0);
  assert.equal(read(single).item, null);
});
