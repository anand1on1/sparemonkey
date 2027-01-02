import { live } from "./live.mjs";
// Only anonymous reads of the buyer catalogue. Construct both requests and
// responses here so shopper cookies and arbitrary origin fields cannot cross.
const headers = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};
const reply = (data, status = 200) => Response.json(data, { headers, status });
const operations = {
  "": { q: 90, brand: 80, vehicle: 80, cat: 2, page: 5, fit: 6 },
  one: { id: 150 },
  items: { ids: 4000 },
  brands: {},
};
export function upstream(url) {
  const op = url.searchParams.get("op") || "";
  if (!Object.hasOwn(operations, op)) return null;
  const dest = new URL("https://shop.internal/catalogue");
  const schema = operations[op];
  if (op) dest.searchParams.set("op", op);
  for (const [key, val] of url.searchParams) {
    if (url.searchParams.getAll(key).length !== 1) return null;
    if (key === "op") continue;
    if (key === "state" && /^[A-Za-z &-]{1,65}$/.test(val)) continue;
    if (
      !Object.hasOwn(schema, key) ||
      val.length > schema[key] ||
      /[\x00-\x1f]/.test(val)
    )
      return null;
    if (!val) continue;
    if (key === "fit" && val !== "listed") return null;
    if (["cat", "page"].includes(key) && !/^\d+$/.test(val)) return null;
    if (key === "ids" && val.split("|").length > 40) return null;
    dest.searchParams.set(key, val);
  }
  if (
    (op === "items" && !dest.searchParams.has("ids")) ||
    (op === "one" && !dest.searchParams.has("id"))
  )
    return null;
  return dest;
}
function part(row) {
  if (
    !row ||
    !["id", "pn", "name", "b"].every((key) => typeof row[key] === "string")
  )
    return null;
  const { id, pn, b, cat, vehicle, models } = row;
  const clean = {
    id,
    pn,
    b,
    name: row.name.replace(/\s*\(SUPPLIER\b[^)]*\)/gi, ""),
    cat: Number.isInteger(cat) && cat >= 0 && cat <= 12 ? cat : 11,
  };
  for (const key of ["catalogueDetail", "edition"])
    if (typeof row[key] === "string" && row[key]) clean[key] = row[key];
  if (b === "T" && typeof row.manual?.name === "string" && Array.isArray(row.manual.list)) {
    const list = row.manual.list.filter(r => Array.isArray(r) && r.length === 8 &&
      r.every((v, i) => i === 4 || i === 5 ? Number.isInteger(v) : typeof v === "string") &&
      /^\/brands\/tata-motors\/lcv\/[a-z0-9-]+\/[a-z0-9-]+$/.test(r[2])).slice(0,160);
    if (list.length) {
      const [model, group, , section] = list[0];
      const others = new Set(list.map(r => r[0])).size - 1;
      const name = row.manual.name;
      const description = "Tata Motors " + pn + " · " + name + ". " +
        "The " + model + " catalogue lists this part under " + group +
        (group.toLowerCase() === section.toLowerCase() ? "" : " · " + section) + "." +
        (others ? " Also listed for " + others + " other model" + (others > 1 ? "s." : ".") : "");
      clean.manual = { name, description, list };
    }
  }
  if (b === "T" && typeof row.truckFit?.name === "string" && Array.isArray(row.truckFit.list)) {
    const list = row.truckFit.list.filter(r => Array.isArray(r) && r.length === 3 &&
      r.every(v=>typeof v==="string" && v.length<=240) &&
      /^\/brands\/tata-motors\/trucks\/[a-z0-9-]+\/[a-z0-9-]+\?q=[A-Z0-9]+$/.test(r[2]) && r[2].endsWith("?q="+pn));
    if (list.length) {
      const name = row.truckFit.name;
      const count = new Set(list.map(r=>r[0])).size;
      const description = "Tata Motors " + pn + " · " + name + ". Listed under " + list[0][1] +
        " for Tata " + list[0][0] + (count>1 ? " and " + (count-1) + " other " + (count===2?"model":"models") : "") +
        ". Check the MAT chassis prefix and assembly before ordering.";
      clean.truckFit = {name,description,list};
    }
  }
  if (typeof vehicle === "string") clean.vehicle = vehicle;
  if (Array.isArray(models))
    clean.models = models.filter((v) => typeof v === "string").slice(0, 50);
  for (const key of [
    "mrp",
    "listPrice",
    "priceHigh",
    "discount",
    "onRequest",
    "estimate",
    "moq",
    "stock",
    "sale",
    "off",
    "ship",
  ]) {
    if (Number.isFinite(row[key]) && row[key] > 0) clean[key] = row[key];
  }
  if (row.ship === 0) clean.ship = 0;
  if (typeof row.dispatch === "string") clean.dispatch = row.dispatch;
  if (Array.isArray(row.links))
    clean.links = row.links
      .filter((r) => typeof r?.pn === "string" && typeof r?.b === "string")
      .map(({ pn, b, check }) => ({ pn, b, ...(check === true ? {check:true} : {}) }));
  return clean;
}
export function sanitize(op, body) {
  if (op === "one" && Object.hasOwn(body, "item"))
    return { item: part(body.item) };
  if (!Array.isArray(body.list)) throw new Error("Catalogue unavailable");
  if (op === "brands") {
    const list = body.list
      .filter((p) => typeof p?.b === "string")
      .map(({ b, off, discount, onRequest, image }) => ({
        ...(typeof image === "string" && /^[a-f0-9-]{36}$/.test(image)
          ? { image }
          : {}),
        b,
        ...(onRequest === true ? { onRequest: true } : {}),
        ...Object.fromEntries(
          Object.entries({ off, discount, onRequest }).filter(
            ([, n]) => Number.isFinite(n) && n > 0 && n <= 100,
          ),
        ),
      }));
    const counts = Object.fromEntries(
      list.map(({ b }) => [b, Number(body.counts?.[b]) || 0]),
    );
    const vehicles = (body.vehicles || []).filter(
      (v) =>
        Array.isArray(v) &&
        v.length === 2 &&
        typeof v[0] === "string" &&
        Number.isInteger(v[1]),
    );
    const tataModels = body.tataLCV === true && Array.isArray(body.tataModels)
      ? body.tataModels.filter(row => Array.isArray(row) && row.length === 3 &&
        typeof row[0] === "string" && row[0].length <= 90 &&
        typeof row[1] === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(row[1]) &&
        Number.isSafeInteger(row[2]) && row[2] > 0).slice(0,150)
      : [];
    const tataTrucks = Array.isArray(body.tataTrucks) ? body.tataTrucks.filter(r =>
      Array.isArray(r)&&r.length===3&&typeof r[0]==="string"&&r[0].length<=90&&
      typeof r[1]==="string"&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r[1])&&Number.isSafeInteger(r[2])&&r[2]>0).slice(0,400) : [];
    return { list, counts, vehicles, ...(tataTrucks.length?{tataTrucks}:{}), ...(body.tataLCV === true ? {tataLCV:true,tataModels} : {}) };
  }
  return {
    list: body.list.map(part).filter(Boolean),
    ...(!op && Array.isArray(body.comparisons) ? {
      comparisons: body.comparisons.filter(r =>
        ["from","number","b","pn"].every(k=>typeof r?.[k]==="string" && r[k].length>0 && r[k].length<=90))
        .map(({from,number,b,pn,check})=>({from,number,b,pn,check:check===true}))
    } : {}),
    more: body.more === true,
  };
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === "www.sparebucket.in") {
      url.protocol = "https:";
      url.host = "sparebucket.in";
      url.port = "";
      return Response.redirect(url.href, 308);
    }
    if (url.hostname === "sparebucket.in" && url.protocol === "http:") {
      url.protocol = "https:";
      return Response.redirect(url.href, 308);
    }
    if (url.pathname !== "/api/catalogue") {
      if (url.origin === "https://sparebucket.in") return live(request, env, sanitize);
      if (url.pathname.startsWith("/api/") || url.pathname === "/admin")
        return reply({}, 404);
      return env.ASSETS.fetch(request);
    }
    if (request.method !== "GET") return reply({}, 405);
    const target = upstream(url);
    if (!target) return reply({}, 400);
    let stage = "gateway";
    try {
      const response = await env.SHOP.fetch(target.toString(), {
        headers: {
          Accept: "application/json",
          "x-state": encodeURIComponent(url.searchParams.get("state") || ""),
        },
        redirect: "manual",
      });
      if (
        !response.ok ||
        !response.headers.get("content-type")?.includes("application/json")
      )
        return reply(
          { error: "catalogue-response", status: response.status },
          503,
        );
      stage = "catalogue-format";
      return reply(
        sanitize(target.searchParams.get("op"), await response.json()),
      );
    } catch {
      return reply({ error: stage }, 503);
    }
  },
};
