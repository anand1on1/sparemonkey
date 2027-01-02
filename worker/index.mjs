import {deskUI} from "./desk-ui.mjs";
import {desk,initPacks} from "./desk.mjs";
import {initAlerts,schedule,deliver} from "./notifications.mjs";
import { truckUpload } from "./truck-upload.mjs";
import { tataUpload } from "./tata-upload.mjs";
import { Exchange } from "./exchange.mjs";
import { Commerce } from "./commerce.mjs";
import shopPage from "../dist/shop.html";
import priceWorker from "../dist/price.html";
export { BuyerAPI } from "./shop-gateway.mjs";
import migration from "../dist/migration.html";
import { ShopDB } from "./shop-store.mjs";
import { DurableObject } from "cloudflare:workers";
import page from "../dist/index.html";
import { roleFor, writeAllowed, validSnapshot, LIMIT } from "./access.mjs";
const protectedHeaders = {
  "cache-control": "private, no-store, max-age=0",
  "x-robots-tag": "noindex, nofollow, noarchive",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "content-security-policy":
    "default-src 'none'; script-src 'unsafe-inline' blob:; connect-src 'self' blob:; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; worker-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
function answer(s, status = 200, type = "text/plain") {
  return new Response(s, {
    status,
    headers: { ...protectedHeaders, "content-type": type + "; charset=utf-8" },
  });
}
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname,
      role = await roleFor(ctx, env);
    if (!role)
      return answer(
        "Private finder. Access sign-in and a permitted email are required.",
        403,
      );
    if (path.startsWith("/shop") || path.startsWith("/sb-store/")) {
      if (role !== "admin") return answer("Permission denied", 403);
      if (request.method === "GET" && path === "/shop/references")
        return answer(deskUI, 200, "text/html");
      if (request.method === "GET" && path === "/shop/trucks")
        return answer(truckUpload, 200, "text/html");
      if (request.method === "GET" && path === "/shop/tata")
        return answer(tataUpload, 200, "text/html");
      if (request.method === "GET" && path === "/shop") {
        const r = answer(shopPage, 200, "text/html");
        r.headers.set(
          "content-security-policy",
          "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data: https://sparebucket-storefront.piyushaanand-anand9.workers.dev/sb-store/; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'",
        );
        return r;
      }
      if (request.method === "GET" && path === "/sb-store/tata-prices.js")
        return answer(priceWorker, 200, "text/javascript");
      const lib = {
        "/sb-store/lib/pdf.min.mjs": "pdflib",
        "/sb-store/lib/pdf.worker.min.mjs": "workerlib",
        "/sb-store/lib/xlsx.js": "sheetlib",
        "/sb-store/lib/zip.js": "ziplib",
      }[path];
      if (lib && request.method === "GET") {
        const packed = page.split('id="' + lib + '">')[1].split("</script>")[0];
        const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
        return new Response(
          new Blob([bytes])
            .stream()
            .pipeThrough(new DecompressionStream("gzip")),
          {
            headers: {
              "content-type": "text/javascript",
              "cache-control": "private, max-age=3600",
              "x-content-type-options": "nosniff",
            },
          },
        );
      }
      if (path !== "/shop/api/store" && path !== "/shop/api/market")
        return answer("Not found", 404);
      if (
        request.method !== "GET" &&
        !(
          request.method === "POST" &&
          writeAllowed(request, role) &&
          +request.headers.get("content-length") <= 19500000
        )
      )
        return answer("Permission denied", 403);
      const obj = env.SHOP_STAGING.get(
        env.SHOP_STAGING.idFromName("shop-staging-v1"),
      );
      const res = await obj.fetch(
        (path === "/shop/api/market"
          ? "https://storage.invalid/market-admin"
          : "https://storage.invalid/manager") + new URL(request.url).search,
        { method: request.method, body: request.body },
      );
      if (
        path === "/shop/api/market" &&
        res.headers.get("content-type") === "image/jpeg"
      )
        return res;
      return answer(await res.text(), res.status, "application/json");
    }
    if (path === "/migration" || path === "/migration/api") {
      if (role !== "admin") return answer("Permission denied", 403);
      if (path === "/migration" && request.method === "GET") {
        const page = answer(migration, 200, "text/html");
        page.headers.set(
          "content-security-policy",
          "default-src 'none'; connect-src 'self'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        );
        return page;
      }
      if (path !== "/migration/api") return answer("Not found", 404);
      if (
        request.method !== "GET" &&
        !(request.method === "POST" && writeAllowed(request, role))
      )
        return answer("Permission denied", 403);
      if (
        request.method === "POST" &&
        !(
          Number(request.headers.get("content-length")) > 0 &&
          Number(request.headers.get("content-length")) <= 3000000
        )
      )
        return answer("Invalid size", 413);
      const target = env.SHOP_STAGING.get(
        env.SHOP_STAGING.idFromName("shop-staging-v1"),
      );
      try {
        const res = await target.fetch(
          new Request("https://storage.invalid/private", {
            method: request.method,
            body: request.body,
          }),
        );
        return answer(await res.text(), res.status, "application/json");
      } catch {
        return answer("Private storage unavailable", 503);
      }
    }
    if (path === "/" && request.method === "GET")
      return answer(page, 200, "text/html");
    if (path === "/api/session" && request.method === "GET")
      return answer(JSON.stringify({ role }), 200, "application/json");
    if (path !== "/api/catalogue" && path !== "/api/restore")
      return answer("Not found", 404);
    if (request.method === "GET" && path === "/api/catalogue") {
    } else if (
      (request.method === "PUT" && path === "/api/catalogue") ||
      (request.method === "POST" && path === "/api/restore")
    ) {
      if (!writeAllowed(request, role)) return answer("Permission denied", 403);
      if (Number(request.headers.get("content-length")) > LIMIT)
        return answer("Snapshot exceeds 12 MiB", 413);
    } else return answer("Method not allowed", 405);
    const obj = env.CATALOGUE.get(
      env.CATALOGUE.idFromName("supplier-catalogue-v1"),
    );
    try {
      const res = await obj.fetch(request);
      const out = new Response(res.body, res);
      for (const [k, v] of Object.entries(protectedHeaders))
        out.headers.set(k, v);
      return out;
    } catch {
      return answer("Storage unavailable. Retry without closing the tab.", 503);
    }
  },
};
export class Catalogue extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = ctx.storage.sql;
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS pieces (slot INT, seq INT, value BLOB NOT NULL, PRIMARY KEY(slot,seq))",
    );
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS current (id INTEGER PRIMARY KEY, version INTEGER NOT NULL, slot INTEGER NOT NULL, saved INTEGER NOT NULL)",
    );
    this.db.exec("INSERT OR IGNORE INTO current VALUES(1,0,0,0)");
  }
  state() {
    return this.db
      .exec("SELECT version,slot,saved FROM current WHERE id=1")
      .one();
  }
  async fetch(req) {
    if (req.method === "GET") {
      const { version, slot, saved } = this.state();
      const headers = {
        "X-Revision": String(version),
        "X-Saved": String(saved),
        "Content-Type": "application/json",
      };
      if (!version) return new Response("null", { headers });
      const data = Array.from(
        this.db.exec(
          "SELECT value FROM pieces WHERE slot=? ORDER BY seq",
          slot,
        ),
        (c) => c.value,
      );
      return new Response(new Blob(data), { headers });
    }
    const restore = req.method === "POST";
    const expected = req.headers.get("if-match");
    let bytes;
    if (!restore) {
      const len = Number(req.headers.get("content-length"));
      if (!len || len > LIMIT) return answer("Invalid size", 413);
      bytes = await req.arrayBuffer();
      if (bytes.byteLength > LIMIT)
        return answer("Snapshot exceeds 12 MiB", 413);
      try {
        if (!validSnapshot(JSON.parse(new TextDecoder().decode(bytes))))
          return answer("Invalid catalogue", 400);
      } catch {
        return answer("Invalid data", 400);
      }
    }
    // Check after reading the body. There is no await between this check and commit.
    const { version, slot } = this.state(),
      target = 1 - slot;
    if (expected !== '"' + version + '"')
      return answer("Catalogue changed. Reload before saving.", 409);
    if (restore && version < 2) return answer("No previous version", 409);
    const now = Date.now();
    this.ctx.storage.transactionSync(() => {
      if (!restore) {
        this.db.exec("DELETE FROM pieces WHERE slot=?", target);
        const size = 128 * 1024;
        for (let i = 0; i < bytes.byteLength; i += size)
          this.db.exec(
            "INSERT INTO pieces VALUES(?,?,?)",
            target,
            i / size,
            bytes.slice(i, i + size),
          );
      }
      this.db.exec(
        "UPDATE current SET slot=?,version=?,saved=? WHERE id=1",
        target,
        version + 1,
        now,
      );
    });
    return answer(
      JSON.stringify({ version: version + 1, saved: now }),
      200,
      "application/json",
    );
  }
}

export class ShopStorage extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = new ShopDB(ctx.storage);
    initAlerts(this.db);
    initPacks(this.db);
  }
  async alarm() {
    await deliver(this.db,this.env.SB_ALERTS);
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/market" || url.pathname === "/market-admin") {
      try {
        this.exchange ??= new Exchange(this.db);
        const result = await this.exchange.handle({
          admin: url.pathname === "/market-admin",
          method: request.method,
          query: Object.fromEntries(url.searchParams),
          body: request.method === "POST" ? await request.json() : {},
          session: request.headers.get("x-session") || "",
          client: request.headers.get("x-client") || "unknown",
        });
        if (result.jpeg)
          return new Response(
            Uint8Array.from(atob(result.jpeg), (c) => c.charCodeAt(0)),
            {
              headers: {
                "content-type": "image/jpeg",
                "cache-control": "private, max-age=60",
                "x-content-type-options": "nosniff",
                "content-security-policy": "default-src 'none'",
              },
            },
          );
        return Response.json(result, {
          headers: { "cache-control": "private, no-store" },
        });
      } catch (e) {
        return Response.json(
          {
            error: e.status
              ? e.message
              : "Unable to process marketplace request.",
          },
          { status: e.status || 503 },
        );
      }
    }
    if (url.pathname === "/manager" || url.pathname === "/buyer") {
      const admin = url.pathname === "/manager";
      try {
        const user = admin ? "" : request.headers.get("x-session") || "";
        const region = request.headers.has("x-state")
          ? decodeURIComponent(request.headers.get("x-state"))
          : undefined;
        const payload =
          request.method === "POST"
            ? await request.json()
            : Object.fromEntries(url.searchParams);
        if (
          !admin &&
          !user &&
          (request.method !== "GET" ||
            !["", "one", "items", "brands", "map", "tataLCV", "tataTrucks"].includes(payload.op || ""))
        )
          return Response.json({}, { status: 403 });
        if (user && !/^[0-9a-f]{64}$/.test(user))
          return Response.json({}, { status: 403 });
        if (admin && typeof payload?.op==="string" && payload.op.startsWith("desk"))
          return Response.json(await desk(this,request.method,payload));
        this.shop ??= new Commerce(this.db);
        const result = this.shop.execute({
          admin,
          method: request.method,
          payload,
          user,
          client: request.headers.get("x-client"),
          region: admin ? undefined : region,
        });
        // The outbox is committed with the ticket. Scheduling failures must never
        // tell a customer to repeat an already successful order.
        if ((!admin && request.method==="POST" && ["create","update"].includes(payload.op)) ||
            (admin && request.method==="GET" && payload.op==="state")) {
          try { await schedule(this.db); } catch { console.warn("Queued alert needs scheduling"); }
        }
        return Response.json(result);
      } catch (e) {
        return Response.json(
          { error: e.status ? e.message : "Shop data unavailable." },
          { status: e.status || 503 },
        );
      }
    }
    try {
      if (request.method === "GET") return Response.json(this.db.status());
      if (request.method !== "POST") return Response.json({}, { status: 405 });
      return Response.json(await this.db.run(await request.json()));
    } catch {
      return Response.json({}, { status: 400 });
    }
  }
}
