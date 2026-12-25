// This job runs without deployment secrets.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
const origin = new URL(process.argv[2]);
assert.match(
  origin.origin,
  /^https:\/\/sparebucket-storefront\.[a-z0-9-]+\.workers\.dev$/,
);
const html = readFileSync("dist/index.html", "utf8");
const assets = Array.from(
  html.matchAll(/\/assets\/shop-[a-f0-9]+\.(?:css|js)/g),
  (m) => m[0],
);
const check = async (path) =>
  fetch(new URL(path, origin), {
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
for (let count = 0; ; count++) {
  try {
    const res = await check("/?revision=" + process.env.GITHUB_SHA);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("x-robots-tag") || "", /noindex/);
    const body = await res.text();
    assert.ok(body.includes('content="' + process.env.GITHUB_SHA + '"'));
    for (const path of assets) {
      assert.ok(body.includes(path));
      const r = await check(path);
      assert.equal(r.status, 200);
      assert.match(r.headers.get("content-type"), /css|javascript/);
    }
    const detail = await check("/part/B~A4001500250");
    assert.equal(detail.status, 200);
    assert.ok(
      (await detail.text()).includes(
        'content="' + process.env.GITHUB_SHA + '"',
      ),
    );
    console.log(
      "Verified homepage, revision, noindex, JS, CSS and direct product link at",
      origin.origin,
    );
    break;
  } catch (err) {
    if (count === 14) throw err;
    await wait(5000);
  }
}
const r = await check("/api/catalogue?op=brands");
const data = await r.json();
if (!r.ok) console.log("Catalogue failed at", data.error, data.status);
assert.equal(r.status, 200);
assert.ok(
  data.list?.length > 0 &&
    Object.values(data.counts).reduce((a, b) => a + b, 0) > 200000,
);
const item = await (
  await check("/api/catalogue?op=one&id=B~A4001500250")
).json();
assert.equal(item.item.pn, "A4001500250");
for (const key of ["vendor", "cost", "quote", "source", "discountId"])
  assert.ok(!(key in item.item));
assert.equal((await check("/api/store?op=state")).status, 404);
console.log(
  "Public brand catalogue available. Product read and preview privacy verified.",
);
