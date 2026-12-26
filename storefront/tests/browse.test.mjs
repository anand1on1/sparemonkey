import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../server.mjs";
import { readFileSync } from "node:fs";
import { cats, productTitle } from "../src/common.js";
import { directory } from "../src/browse.js";
const domain = "https://sparebucket.in";
const page = name => worker.fetch(new Request(domain + name), env);
const product = { id: "T~0/12", pn: "0/12", name: "Test filter", b: "T", cat: 0, vehicle: "2518", mrp: 23, edition: "Jun 2022", cost: "PRIVATE", vendor: "PRIVATE" };
const env = {
  ASSETS: { fetch: () => new Response(readFileSync("dist/index.html"), {headers:{"x-robots-tag":"noindex"}}) },
  SHOP: { fetch(target) {
    const p = new URL(target).searchParams;
    if (p.get("op") === "brands")
      return Response.json({ list: [{b:"T"}, {b:"Example & Sons"}, {b:"Empty"}],
        counts: { T: 48, "Example & Sons": 4, Empty: 0, "Hidden": 500 },
        vehicles: [["2518", 42], ["X5", 0], ["Model 320", 12]] });
    if (p.get("op") === "map") return Response.json({ pages: 2, ids: [product.id] });
    if (p.get("op") === "one") return Response.json({ item: product });
    if (p.has("vehicle")) assert.equal(p.get("fit"), "listed");
    if (p.has("brand")) assert.equal(p.get("brand"), "T");
    if (p.has("cat")) assert.equal(p.get("cat"), "0");
    return Response.json({ list: Number(p.get("page")) < 4 ? [product] : [], more: Number(p.get("page")) < 3 });
  } }
};
test("multiple model numbers stay visible in the public part title", async () => {
  assert.equal(productTitle({ ...product, models: ["2518", "2523"] }), "Test Filter for Tata Motors 2518 / 2523");
  const [entry] = directory("vehicles", { vehicles: [["2523", 2]] });
  assert.equal(entry.path, "/vehicles/tata-2523");
  assert.equal((await page("/vehicles/2523")).headers.get("location"), domain + entry.path);
});
test("the sitemap links both product chunks and all published browse collections", async () => {
  const index = await (await page("/sitemap.xml")).text();
  assert.match(index, /sitemap-catalogue\.xml/);
  assert.match(index, /sitemap-2\.xml/);
  const xml = await (await page("/sitemap-catalogue.xml")).text();
  assert.equal(xml.match(/<loc>/g).length, 3 + cats.length + 2 + 2);
  assert.match(xml, /\/brands\/example-sons</);
  assert.match(xml, /\/vehicles\/model-320</);
  assert.match(xml, /\/categories\/clutch-transmission</);
  assert.doesNotMatch(xml, /hidden|empty|x5|view=|page\//i);
  const collisions = directory("brands", { list:[{b:"A-B"}, {b:"A B"}], counts:{"A-B":2,"A B":1} });
  assert.notEqual(collisions[0].path, collisions[1].path);
});
test("native links connect home, directories, paginated results and product pages before JS", async () => {
  for (const route of ["/","/brands","/categories","/vehicles","/brands/tata-motors",
      "/vehicles/tata-2518", "/categories/filters", "/brands/tata-motors/page/2","/part/T~0!s12"]) {
    const response = await page(route);
    assert.equal(response.status, 200, route);
    assert.equal(response.headers.has("x-robots-tag"), false);
    const body = await response.text();
    assert.equal(body.match(/<h1>/g)?.length, 1);
    assert.ok(body.includes('rel="canonical" href="' + domain + route + '"'));
    assert.doesNotMatch(body, /PRIVATE|noindex/);
    assert.equal(body.split("</head>")[0].includes('name="google-site-verification"'), route === "/");
    assert.match(body, /href="\/brands"/);
    if (route !== "/") {
      const schemas = Array.from(body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g), m=>JSON.parse(m[1]));
      assert.ok(schemas.some(s => s["@type"] === "BreadcrumbList" && s.itemListElement.at(-1).item === domain + route));
    }
    if (route === "/brands") assert.match(body, /Example &amp; Sons/);
    if (route.startsWith("/part/")) {
      assert.match(body, /href="\/brands\/tata-motors"/);
      assert.match(body, /href="\/categories\/filters"/);
      assert.match(body, /href="\/vehicles\/tata-2518"/);
      assert.doesNotMatch(body, /"Offer"/);
      assert.match(body, /"@type":"ItemPage"/);
      assert.match(body, /"propertyID":"MPN","value":"0\/12"/);
      assert.match(body, /<dt>Part number<\/dt><dd><b>0\/12<\/b>/);
      assert.match(body, /Reference MRP ₹23 · Jun 2022/);
      assert.match(body, /Representative category photo/);
      assert.doesNotMatch(body, /Your session is unavailable/);
    } else if (route.split("/").length > 2) {
      assert.match(body, /href="\/part\/T~0!s12"/);
      assert.match(body, /\/page\/[23]">Next/);
      if (route.endsWith("/2")) assert.match(body, /href="\/brands\/tata-motors">Previous/);
    }
  }
});
test("redirect duplicate page paths, exclude filters and reject empty or invalid URLs", async () => {
  for (const path of ["/vehicles/tata-2518/page/1","/vehicles/tata-2518/"])
    assert.equal((await page(path)).headers.get("location"), domain + "/vehicles/tata-2518");
  for (const path of ["/brands/hidden","/brands/empty","/brands/to-market","/vehicles/no","/brands/tata-motors/page/55","/categories/filters/page/0"])
    assert.equal((await page(path)).status,404);
  assert.match(await (await page("/?view=search")).text(), /noindex,follow/);
});

test("only actual in-stock sales supply price markup", async () => {
  const html = async (stock) => {
    const shopper = { ...env, SHOP: { fetch(target) {
      if (new URL(target).searchParams.get("op") === "one")
        return Response.json({ item: { ...product, sale: 19, stock } });
      return env.SHOP.fetch(target);
    } } };
    return (await worker.fetch(new Request(domain + "/part/T~0!s12"), shopper)).text();
  };
  assert.doesNotMatch(await html(0), /"Offer"/);
  const body = await html(2);
  assert.match(body, /"@type":"Product"/);
  assert.match(body, /"@type":"Offer","price":19,"priceCurrency":"INR"/);
  assert.match(body, /<strong>₹19<\/strong>/);
  assert.doesNotMatch(body, /PRIVATE/);
});
