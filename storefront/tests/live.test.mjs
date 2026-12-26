import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../server.mjs";
import { readFileSync } from "node:fs";
const domain = "https://sparebucket.in";
const req = (path, options) => new Request(domain + path, options);
const path = "/api/store";
test("Personal sessions exist only on the shop domain and are never chosen by input fields", async () => {
  let seen;
  const env = {
    SHOP: {
      async fetch(url, opts) {
        seen = { url, opts };
        return Response.json({ db: { manager: false } });
      },
    },
  };
  const res = await worker.fetch(
    req(path + "?op=state", {
      headers: { "x-session": "a".repeat(64), cookie: "other=secret" },
    }),
    env,
  );
  assert.equal(res.status, 200);
  const visitor = res.headers.get("set-cookie");
  assert.match(
    visitor,
    /^__Host-sb_visitor=[0-9a-f]{64}; .*Path=\/; Secure; HttpOnly; SameSite=Lax/,
  );
  assert.match(res.headers.get("cache-control"), /no-store/);
  assert.equal(seen.url, "https://shop.internal/catalogue?op=state");
  const key = seen.opts.headers["x-session"];
  assert.match(key, /^[a-f0-9]{64}$/);
  assert.notEqual(key, "a".repeat(64));
  assert.ok(!visitor.includes(key));
  assert.equal(seen.opts.headers.cookie, undefined);
  const submit = (more = {}, data = {}, source = domain) =>
    worker.fetch(
      new Request(source + path, {
        method: "POST",
        headers: {
          Origin: domain,
          "Content-Type": "application/json",
          "X-Store": "1",
          cookie: visitor.split(";")[0],
          ...more,
        },
        body: JSON.stringify({
          op: "cart",
          version: "1/0",
          data: { id: "X~1", qty: 1 },
          ...data,
        }),
      }),
      env,
    );
  assert.equal((await submit({ Origin: "https://example.com" })).status, 403);
  assert.equal((await submit({ cookie: "" })).status, 403);
  assert.equal((await submit({ "X-Store": "" })).status, 403);
  assert.equal((await submit({}, { op: "discount" })).status, 403);
  assert.equal(
    (await submit({}, {}, "https://preview.workers.dev")).status,
    404,
  );
  assert.equal(
    (
      await submit(
        { "x-session": "b".repeat(64) },
        { admin: true, manager: true },
      )
    ).status,
    200,
  );
  assert.equal(seen.opts.headers["x-session"], key);
  assert.equal(JSON.parse(seen.opts.body).admin, undefined);
  assert.equal(
    (await worker.fetch(req("/api/store?op=state&desk=1"), env)).status,
    405,
  );
});
test("Search indexing and product metadata apply only to the public shop", async () => {
  const env = {
    ASSETS: {
      fetch: async () =>
        new Response(readFileSync("dist/index.html"), {
          headers: { "Content-Type": "text/html", "X-Robots-Tag": "noindex" },
        }),
    },
    SHOP: {
      async fetch(target) {
        const u = new URL(target);
        if (u.searchParams.get("op") === "brands")
          return Response.json({ list: [{ b: "X" }], counts: { X: 1 } });
        if (u.searchParams.get("op") === "map")
          return Response.json({ pages: 2, ids: ["X~123/4"] });
        return Response.json({
          item:
            u.searchParams.get("id") === "X~123/4"
              ? {
                  id: "X~123/4",
                  pn: "123/4",
                  name: "Alternator </title><script>",
                  b: "X",
                }
              : null,
        });
      },
    },
  };
  const page = await worker.fetch(req("/part/X~123!s4"), env);
  assert.ok(!page.headers.has("x-robots-tag"));
  const html = await page.text();
  assert.ok(!html.includes("noindex,nofollow"));
  assert.ok(!html.includes("</title><script>"));
  assert.match(html, /application\/ld\+json/);
  assert.ok(
    html.includes('rel="canonical" href="' + domain + '/part/X~123!s4"'),
  );
  const xml = await (await worker.fetch(req("/sitemap-1.xml"), env)).text();
  assert.ok(xml.includes(domain + "/part/X~123!s4"));
  assert.equal((await worker.fetch(req("/part/unknown"), env)).status, 404);
  assert.equal((await worker.fetch(req("/sitemap-3.xml"), env)).status, 404);
  const preview = await worker.fetch(
    new Request("https://preview.workers.dev/"),
    env,
  );
  assert.equal(preview.headers.get("x-robots-tag"), "noindex");
  const www = await worker.fetch(
    new Request("https://www.sparebucket.in/part/X~1?q=1"),
    env,
  );
  assert.equal(www.headers.get("location"), domain + "/part/X~1?q=1");
});

test("Vendor accounts stay separate from buyer cookies and cannot moderate listings", async () => {
  const key = "c".repeat(48);
  let seen;
  const env = {
    SHOP: {
      async fetch(url, opts) {
        seen = { url, opts };
        return Response.json({ sessionId: key, ok: true });
      },
    },
  };
  const send = (op, origin = domain) =>
    worker.fetch(
      req("/api/market", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin,
          "x-store": "1",
          cookie: "__Host-sb_visitor=" + "a".repeat(64),
          "x-session": "forged",
        },
        body: JSON.stringify({ op, data: {}, admin: true }),
      }),
      env,
    );
  assert.equal(
    (await send("register", "https://elsewhere.invalid")).status,
    403,
  );
  for (const op of ["review", "vendor", "policy", "style", "reset"])
    assert.equal((await send(op)).status, 403);
  assert.equal(seen, undefined);
  const res = await send("login");
  assert.equal(res.status, 200);
  assert.match(
    res.headers.get("set-cookie"),
    /^__Host-sb_vendor=[a-f0-9]{48}; .*Secure; HttpOnly; SameSite=Strict/,
  );
  assert.equal((await res.json()).sessionId, undefined);
  assert.equal(seen.opts.headers["x-session"], undefined);
  assert.equal(JSON.parse(seen.opts.body).admin, undefined);
  assert.equal(seen.url, "https://shop.internal/market");
  assert.match(res.headers.get("cache-control"), /no-store/);
});
