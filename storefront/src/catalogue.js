import listings from "./featured.json" with { type: "json" };
import { names, norm } from "./common.js";
export const LIVE = "https://sparebucket.in";
export const production =
  typeof location !== "undefined" && location.origin === LIVE;
let delivery = "";
export const setDelivery = (value) => {
  delivery = value || "";
};
export const featured = listings.slice(0, 4);
export const stats = {
  counts: { T: 225171, B: 2651, F: 397, S: 184 },
  vehicles: [
    ["2518", 1483],
    ["2528C", 2651],
  ],
};
const storageKey = "sb-read";
const recentParts = new Map();
try {
  for (const entry of JSON.parse(sessionStorage.getItem(storageKey) || "[]"))
    recentParts.set(entry.id, entry);
} catch {}
function remember(parts) {
  for (const p of parts) if (p) recentParts.set(p.id, p);
  while (recentParts.size > 120)
    recentParts.delete(recentParts.keys().next().value);
  try {
    sessionStorage.setItem(
      storageKey,
      JSON.stringify([...recentParts.values()]),
    );
  } catch {}
}
export function sample(params) {
  const parts = new Map(listings.map((p) => [p.id, p]));
  for (const [id, { pn, name, cat, vehicle, b }] of recentParts)
    parts.set(id, { id, pn, name, cat, vehicle, b });
  const { op, id, ids, brand, vehicle, cat, q } = params;
  if (op === "brands")
    return {
      ...stats,
      list: Object.keys(stats.counts).map((b) => ({ b })),
      sample: true,
    };
  if (op === "one") return { item: parts.get(id), sample: true };
  if (op === "items")
    return {
      list: ids
        .split("|")
        .map((k) => parts.get(k))
        .filter(Boolean),
      sample: true,
    };
  const terms = (q || "").split(/\s+/).map(norm);
  const list = [...parts.values()].filter(
    (p) =>
      (!brand || brand === p.b) &&
      (!vehicle || p.vehicle === vehicle) &&
      (cat == null || cat === "" || +cat === p.cat) &&
      terms.every((t) =>
        norm([p.pn, p.name, names(p.b), p.vehicle].join(" ")).includes(t),
      ),
  );
  return { list, more: false, sample: true };
}
export async function get(params, signal) {
  if (params.op === "items" && !params.ids) return { list: [] };
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v != null && v !== ""),
  );
  if (delivery) query.set("state", delivery);
  if (
    params.op === "items" &&
    (params.ids.length > 3600 || params.ids.split("|").length > 40)
  ) {
    const ids = params.ids.split("|"),
      list = [];
    while (ids.length) {
      const segment = await get(
        { op: "items", ids: ids.splice(0, 16).join("|") },
        signal,
      );
      list.push(...segment.list);
    }
    return { list };
  }
  try {
    const r = await fetch("/api/catalogue?" + query, {
      credentials: "omit",
      signal,
    });
    if (!r.ok) throw Error("Unavailable");
    const result = await r.json();
    if (params.op !== "brands") remember(result.list || [result.item]);
    return result;
  } catch (e) {
    if (signal?.aborted) throw e;
    if (production)
      return {
        item: null,
        list: [],
        vehicles: [],
        counts: {},
        unavailable: true,
      };
    return sample(params);
  }
}

export async function session(op, data, version) {
  const res = await fetch("/api/store" + (op ? "" : "?op=state"), {
    method: op === "forget" ? "DELETE" : op ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "X-Store": "1" },
    body:
      op && op !== "forget" ? JSON.stringify({ op, data, version }) : undefined,
    cache: "no-store",
    redirect: "error",
    credentials: "same-origin",
  });
  const r = await res.json();
  if (!res.ok || (!r.db && !r.cleared))
    throw Object.assign(
      Error(r.error || "Could not load your details. Try again."),
      { status: res.status },
    );
  setDelivery(r.db?.region);
  return r;
}
