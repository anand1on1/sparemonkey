import { readFileSync, readdirSync, existsSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { upstream, sanitize } from "../server.mjs";
import { sample } from "../src/catalogue.js";
import { url } from "../src/common.js";
const read = (path) => readFileSync(path, "utf8");
const config = JSON.parse(read("wrangler.json"));
test("Only the buyer entrypoint is bound, with no domain or storage bindings", () => {
  assert.equal(config.name, "sparebucket-storefront");
  assert.equal(config.workers_dev, true);
  assert.equal(config.preview_urls, false);
  assert.equal(config.assets.directory, "./dist");
  assert.deepEqual(Object.keys(config).sort(), [
    "assets",
    "compatibility_date",
    "main",
    "name",
    "preview_urls",
    "services",
    "workers_dev",
  ]);
  assert.deepEqual(config.services, [
    { binding: "SHOP", service: "sparebucket-finder", entrypoint: "BuyerAPI" },
  ]);
  const html = read("dist/index.html");
  assert.match(html, /noindex,nofollow/);
  assert.match(read("dist/_headers"), /X-Robots-Tag: noindex/);
  for (const file of readdirSync("dist", { recursive: true })) {
    assert.doesNotMatch(
      file,
      /\.(php|sqlite\d*|csv|db|zip|pdf|xlsx?|map|env|json|sbc)$/i,
    );
  }
  for (const ext of ["js", "css"]) {
    const file = html.match(
      new RegExp("/assets/shop-[0-9a-f]{16}\\." + ext),
    )[0];
    assert.ok(existsSync("dist" + file));
    assert.doesNotMatch(
      read("dist" + file),
      /drive\.google\.com|CLOUDFLARE_API_TOKEN|\.sqlite|sparebucket-finder|\/admin\/|\/workspace\/|require\("\.\.\/|@import["']\.\./,
    );
  }
  for (let i = 0; i <= 12; i++)
    assert.ok(existsSync("dist/sb-store/part-" + i + ".webp"));
});
test("Reject writes and unknown catalogue calls", async () => {
  const base = "https://shop.example/api/catalogue";
  assert.equal(
    (await worker.fetch(new Request(base, { method: "POST" }))).status,
    405,
  );
  assert.equal(
    (await worker.fetch(new Request(base + "?op=state"))).status,
    400,
  );
  for (const p of [
    "op=state",
    "desk=1",
    "op=one&op=items",
    "op=__proto__",
    "op=one&key=1",
    "op=items",
    "op=version",
    "op=brands&region=test",
    "page=-3",
    "q=" + "x".repeat(91),
  ]) {
    assert.equal(upstream(new URL(base + "?" + p)), null);
  }
});
test("Forward only anonymous public reads and select safe output fields", async (t) => {
  const product = {
    id: "X~123",
    pn: "123",
    name: "Air filter",
    b: "X",
    cat: 0,
  };
  t.mock.method(globalThis, "fetch", async (target, opts) => {
    assert.equal(String(target), "https://shop.internal/catalogue?q=filter");
    assert.deepEqual(opts.headers, {
      Accept: "application/json",
      "x-state": "Bihar",
    });
    assert.equal(opts.redirect, "manual");
    return Response.json({
      list: [
        { ...product, quote: {}, cost: 1, vendor: "test", source: "test" },
      ],
      profile: {},
      customers: [],
    });
  });
  const res = await worker.fetch(
    new Request("https://shop.example/api/catalogue?q=filter&state=Bihar", {
      headers: {
        cookie: "ignored",
        authorization: "ignored",
        "x-session": "spoof",
        "x-state": "Delhi",
      },
    }),
    { SHOP: globalThis },
  );
  assert.deepEqual(await res.json(), { list: [product], more: false });
  assert.deepEqual(
    sanitize("brands", {
      list: [{ b: "X", off: 6, details: {} }],
      counts: { X: 3, Y: 99 },
    }),
    { list: [{ b: "X", off: 6 }], counts: { X: 3 }, vehicles: [] },
  );
  assert.equal(res.headers.get("cache-control"), "no-store");
});
test("An unavailable origin cannot inject HTML into the preview", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("<html>Not ready</html>"),
  );
  const res = await worker.fetch(
    new Request("https://shop.example/api/catalogue?op=brands"),
    { SHOP: globalThis },
  );
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), {
    error: "catalogue-response",
    status: 200,
  });
});
test("Search works with public highlights when the shop is unavailable", () => {
  const result = sample({ q: "BharatBenz alternator" });
  assert.equal(result.list.length, 1);
  assert.equal(result.sample, true);
  assert.equal(
    sample({ q: "air filter", vehicle: "2518", cat: 0 }).list.length,
    2,
  );
  assert.equal(sample({ q: "air filter", brand: "B" }).list.length, 0);
  assert.equal(sample({ q: "2786-09139908" }).list.length, 1);
  assert.equal(url(result.list[0]), "/part/B~A4001500250");
  const rows = JSON.parse(read("src/featured.json"));
  assert.ok(rows.length <= 12);
  for (const row of rows)
    assert.deepEqual(Object.keys(row).sort(), [
      "b",
      "cat",
      "id",
      "name",
      "pn",
      "vehicle",
    ]);
});
