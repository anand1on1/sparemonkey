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
  const page = ShopDB.prototype.find.call(db, "base", {
    brand: "T", page: 200, exclude: new Set([id(10),id(20),id(2402)]), before: [id(10)]
  });
  assert.equal(page.list[0].id, id(2401));
  assert.equal(page.list[1].id, id(2403));
  assert.equal(page.more, true);
  assert.ok(reads < 8);
});
