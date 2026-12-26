import { test } from "node:test";
import assert from "node:assert/strict";
import { ShopDB } from "../worker/shop-store.mjs";

test("deep paging skips unmodified blocks without dropping changed parts", () => {
  const id = n => "T~" + String(n).padStart(5, "0");
  let reads = 0;
  const db = {
    manifest: () => ({ kind: "base", counts: { parts: 3000 } }),
    record(_, key) {
      if (key === "catalogue/summary")
        return { starts: Array.from({ length: 300 }, (_, i) => id(i*10)), size: 10 };
      if (key.startsWith("lookup/")) return { bT: Array(3000).fill(1).fill(0,0,1) };
      reads++;
      const start = Number(key.slice(6))*10;
      return Array.from({ length: 10 }, (_, i) => [id(start + i), "T", "123", "Pin"]);
    }
  };
  const blocks = new Map();
  const getPage = page => ShopDB.prototype.find.call(db, "base", {
    brand: "T", page, exclude: new Set([id(10),id(20),id(2402)]), before: [id(10)]
  }, blocks);
  const page = getPage(200);
  assert.equal(page.list[0].id, id(2401));
  assert.equal(page.list[1].id, id(2403));
  assert.equal(page.more, true);
  assert.ok(reads < 8);
  reads = 0;
  assert.equal(getPage(201).list[0].id, id(2414));
  assert.ok(reads <= 2);
});

import { Commerce } from "../worker/commerce.mjs";
import { DatabaseSync } from "node:sqlite";
test("anonymous crawls reuse imported edits, refresh after changes and keep buyer sessions separate", () => {
  const db = new DatabaseSync(":memory:");
  let scans = 0;
  const store = new ShopDB({
    sql: { exec(sql, ...values) {
      if (sql.includes("FROM edits")) scans++;
      return db.prepare(sql).all(...values);
    } },
    transactionSync(fn) { return fn(); },
  });
  store.status = () => [
    { ready: true, gen: "base", kind: "base" },
    { ready: true, gen: "live", kind: "live", counts: {changes:0,prices:0,active:0,shoppers:0,tickets:0} },
  ];
  store.record = (_, key) => key === "config/0" ? [[1, 1, "{}"]] :
    key === "catalogue/summary" ? { starts: [], size: 64, brands: {}, vehicles: {} } : { links: [] };
  const server = new Commerce(store);
  const read = (op, user="", id="T~123") => server.execute({ method: "GET", user, payload: { op, id } });
  const insert = db.prepare("INSERT OR REPLACE INTO edits VALUES(?, 'manual', ?)");
  const set = name => insert.run("T~123", JSON.stringify({id:"T~123", name, pn:"123", vehicle:"Test", b:"T", cost:23}));
  set("Test part");
  assert.equal(read("state", "Alice").db.manager, false);
  assert.equal(scans, 0);
  for(let i=0; i<8; i++) {
    assert.equal(read("brands").counts.T, 1);
    const p = read("one").item;
    assert.equal(p.name, "Test part");
    assert.ok(!("cost" in p));
  }
  assert.equal(scans, 1);
  set("Edited name");
  db.exec("UPDATE shop SET revision=revision+1");
  assert.equal(read("one").item.name, "Edited name");
  assert.equal(scans, 2);
  const result = server.execute({ method: "POST", user: "Alice", client: "x",
    payload: { op: "region", data: { region: "Bihar" }, version: read("version","Alice").v } });
  assert.equal(result.db.region, "Bihar");
  assert.notEqual(read("state","Bob").db.region, "Bihar");
  assert.equal(read("one").item.name,"Edited name");
  assert.equal(scans, 2);
  db.close();
});

import { Directory } from "../worker/directory.mjs";
test("subsequent pages reuse public ID positions without caching prices or bypassing exclusions", () => {
  const catalog = new Directory({}, null);
  catalog.gen = "catalogue";
  catalog.counts = { Brand: 3 };
  catalog.list = () => [0,1,2];
  let calls = 0;
  catalog.row = n => { calls++; return ["Brand", String(n), "Test", "", "", 555, 0, 0, [], n % 2]; };
  const lookup = {q: "", brand: "Brand", cat: "", vehicle: "", exclude: new Set()};
  assert.deepEqual([...catalog.find(lookup)], ["Brand~0","Brand~1","Brand~2"]);
  assert.equal(calls, 3);
  assert.deepEqual([...catalog.find({...lookup, cat:"0", exclude:new Set(["Brand~0"])})], ["Brand~2"]);
  assert.equal(calls, 3);
  assert.deepEqual(catalog.browseRows.get(0), ["Brand~0","Brand",0]);
});
