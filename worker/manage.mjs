import { seal } from "./directory.mjs";
import { check, str, uuid, quote, rateBucket } from "./commerce.mjs";
import {
  refKey,
  names,
  makes,
  brandCode,
  norm,
  regions,
  valid,
} from "../client/shop/lib/common.js";
const startsOrEmpty = (s) =>
  !s || (/^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)));
const safeBrand = (s) =>
  norm(s) && !/[~|?#/\\]/.test(s) && !Object.hasOwn(Object.prototype, s);
const pct = (v) => +v >= 0 && +v < 100;
const statesFor = (v) => {
  check(
    Array.isArray(v) && v.every((x) => regions.includes(x)),
    "Select valid delivery states.",
  );
  return [...new Set(v)];
};
export function manage(shop, op, a) {
  const { db, sql } = shop;
  const id = str(a.id, 150),
    name = str(a.name),
    b = str(a.b, 50),
    expires = str(a.expires, 10),
    pn = str(a.pn, 80);
  const first = (k, value) => {
    db[k] = [value, ...db[k].filter((x) => x.id !== value.id)];
  };
  if (op === "brand") {
    check(
      safeBrand(name) &&
        name === brandCode(name) &&
        !Object.hasOwn(makes, name) &&
        !db.brands.some((k) => norm(k) === norm(name)),
      "Choose a unique brand.",
    );
    db.brands.push(name);
    return;
  }
  if (op === "vendor") {
    const prior = db.vendors.find((x) => x.id === id),
      mobile = str(a.mobile, 18);
    check(
      (!id || prior) &&
        norm(name) &&
        !db.vendors.some((v) => id !== v.id && norm(v.name) === norm(name)) &&
        (!mobile || /^\+?[\d -]{7,17}$/.test(mobile)),
      "Check the vendor name and phone.",
    );
    if (prior)
      for (const r of db.rules)
        if (norm(r.vendor) === norm(prior.name)) r.vendor = name;
    first("vendors", { id: id || uuid(), name, mobile, city: str(a.city, 70) });
    return;
  }
  if (op === "discount") {
    const states = a.scope === "india" ? [] : statesFor(a.states),
      vendorIds = [...new Set(a.vendorIds || [])],
      off = +a.off,
      starts = str(a.starts, 10),
      active = a.active === true;
    check(!id || db.discounts.some((x) => x.id === id));
    check(
      Object.hasOwn(makes, b) ||
        db.brands.includes(b) ||
        Object.hasOwn(shop.brands().counts, b),
    );
    check(
      pct(off) &&
        off > 0 &&
        startsOrEmpty(starts) &&
        startsOrEmpty(expires) &&
        (!starts || !expires || starts <= expires) &&
        (a.scope === "india" || states.length),
      "Check dates, discount and selected states.",
    );
    check(
      (!active || vendorIds.length) &&
        vendorIds.every((id) => db.vendors.some((v) => v.id === id)),
      "Assign a vendor to activate a discount.",
    );
    first("discounts", {
      id: id || uuid(),
      off,
      starts,
      expires,
      active,
      b,
      states,
      vendorIds,
      changed: Date.now(),
    });
    return;
  }
  if (op === "rule") {
    const vendor = str(a.vendor),
      basis = a.basis,
      net = +a.net || 0,
      discount = +a.discount || 0,
      trade = +a.trade || 0,
      retail = +a.retail || 0,
      freight = +a.freight || 0,
      states = statesFor(a.states || []),
      advertise = a.advertise === true;
    check(
      vendor &&
        b &&
        valid(expires) &&
        ["Net", "Dealer", "MRP"].includes(basis) &&
        [trade, retail, discount].every(pct) &&
        freight >= 0 &&
        (!a.local || states.length),
    );
    if (basis === "Net") check(net > 0 && pn);
    if (advertise)
      check(
        basis === "MRP" &&
          !freight &&
          Math.max(retail, trade) > 0 &&
          [retail, trade].every(
            (x) => !x || ((discount - x) * 100) / (100 - x) >= db.minMargin,
          ),
        "Insufficient margin.",
      );
    first("rules", {
      id: id || uuid(),
      revision: uuid(),
      b,
      vendor,
      basis,
      pn,
      net,
      discount,
      trade,
      retail,
      freight,
      states,
      expires,
      advertise,
    });
    if (!db.vendors.some((v) => norm(v.name) === norm(vendor)))
      db.vendors.push({ id: uuid(), name: vendor, city: "", mobile: "" });
    return;
  }
  if (op === "offer") {
    const rule = str(a.rule),
      rows = (db.offers[id] || []).filter((r) => r.rule !== rule);
    if (a.remove) {
      if (rule && rows.length) db.offers[id] = rows;
      else delete db.offers[id];
      return;
    }
    const r = db.rules.find((x) => x.id === rule),
      p = shop.part(id, true),
      qty = +a.qty,
      ship = +a.ship || 0,
      dispatch = str(a.dispatch);
    check(
      r &&
        p &&
        Number.isInteger(qty) &&
        qty > 0 &&
        ship >= 0 &&
        dispatch &&
        valid(expires),
    );
    const offer = {
      rule,
      qty,
      ship,
      dispatch,
      expires,
      batch: uuid(),
      base: p.mrp,
      cost: p.cost,
      revision: r.revision,
    };
    check(
      quote({ ...db, region: r.states?.[0] || "" }, p, offer),
      "Invalid price or margin.",
    );
    db.offers[id] = [offer, ...rows];
    return;
  }
  if (op === "settings") {
    check(pct(a.minMargin));
    db.minMargin = +a.minMargin;
    db.tier = a.tier === "Trade" ? "Trade" : "Retail";
    return;
  }
  if (op === "decision") {
    check(
      ["Approved", "Rejected", "Pending", "Reviewed"].includes(a.value) &&
        !Object.hasOwn(Object.prototype, a.key),
    );
    db.decisions[str(a.key, 300)] = a.value;
    return;
  }
  if (op === "toggle") {
    const batch = db.imports.find((x) => x.id === id);
    check(batch);
    batch.enabled = !batch.enabled;
    return;
  }
  const batch = {
    id: uuid(),
    enabled: true,
    time: Date.now(),
    file: str(a.file, 180),
    skipped: 0,
  };
  if (op === "publishDirectory") {
    db.imports.unshift({ ...batch, ...seal(shop, a) });
    return;
  }
  const canonical = (v) => {
    const code = brandCode(str(v, 50));
    return db.brands.find((b) => norm(b) === norm(code)) || code;
  };
  const remember = (b) => {
    if (!Object.hasOwn(makes, b) && !db.brands.includes(b)) db.brands.push(b);
  };
  const codeOk = (v) => v && v.length <= 80 && norm(v) && !/[|?#~]/.test(v);
  if (op === "priceList") {
    const rows = a.rows,
      effective = str(a.effective, 10);
    check(
      Array.isArray(rows) &&
        rows.length > 0 &&
        rows.length <= 10000 &&
        startsOrEmpty(effective),
      "Check the date and list size.",
    );
    const groups = new Map(),
      brands = new Set();
    let added = 0;
    for (const r of rows) {
      const b = canonical(r.b),
        pn = str(r.pn, 81),
        id = b + "~" + pn,
        mrp = Math.round(+r.mrp * 100) / 100,
        cost = r.cost == null ? null : Math.round(+r.cost * 100) / 100;
      check(
        safeBrand(b) &&
          codeOk(pn) &&
          mrp > 0 &&
          mrp < 1e9 &&
          (cost == null || (cost > 0 && cost < 1e9)),
        "Invalid brand, part number or price.",
      );
      brands.add(b);
      check(brands.size <= 500, "Split this file into smaller brand groups.");
      const n = rateBucket(id);
      if (!groups.has(n)) groups.set(n, Object.create(null));
      const group = groups.get(n);
      check(!group[id], "Remove conflicting prices for the same part.");
      group[id] = [mrp, cost];
      if (a.create === true && str(r.name) && !shop.raw(id)) {
        const item = {
          id,
          b,
          pn,
          name: str(r.name, 220),
          cat:
            Number.isInteger(r.cat) && r.cat >= 0 && r.cat <= 11 ? r.cat : 11,
          vehicle: "",
          mrp: 0,
          cost: 0,
        };
        sql.exec(
          "INSERT INTO edits VALUES(?,?,?)",
          id,
          batch.id,
          JSON.stringify(item),
        );
        added++;
        if (shop.cache.size > 64) shop.cache.clear();
      }
    }
    for (const [n, entries] of groups)
      sql.exec(
        "INSERT INTO rates VALUES(?,?,?)",
        batch.id,
        n,
        JSON.stringify(entries),
      );
    if (added) brands.forEach(remember);
    Object.assign(batch, {
      kind: "Brand prices",
      multirates: true,
      effective,
      count: rows.length,
      brands: [...brands],
      added,
    });
  } else if (op === "references") {
    check(
      Array.isArray(a.rows) && a.rows.length && a.rows.length <= 10000,
      "Maximum 10,000 pairs per file.",
    );
    const existing = new Set(shop.getReview().links.map(refKey)),
      rows = [];
    for (const r of a.rows) {
      const b = canonical(r[5] || "T"),
        alt = canonical(r[0]),
        pn = str(r[1], 81),
        other = str(r[2], 81);
      check(
        safeBrand(b) &&
          safeBrand(alt) &&
          codeOk(pn) &&
          codeOk(other) &&
          +r[3] > 0,
        "Invalid cross-reference.",
      );
      const row = [names(alt), pn, other, +r[3], str(r[4], 120), b],
        k = refKey(row);
      if (existing.has(k)) {
        batch.skipped++;
        continue;
      }
      existing.add(k);
      rows.push(row);
    }
    check(rows.length, "These pairs are already in the review queue.");
    for (let n = 0; n < rows.length; n += 250)
      sql.exec(
        "INSERT INTO references_data VALUES(?,?,?)",
        batch.id,
        n,
        JSON.stringify(rows.slice(n, n + 250)),
      );
    Object.assign(batch, {
      kind: "Cross-references",
      pairs: true,
      count: rows.length,
    });
  } else if (op === "pricefile") {
    const prices = a.prices;
    check(
      typeof prices === "string" &&
        prices.length <= 14000000 &&
        prices.endsWith("\n"),
    );
    const groups = new Map();
    let count = 0;
    for (let start = 0; start < prices.length; ) {
      const end = prices.indexOf("\n", start);
      const values =
        /^([^\t\r\n]{1,80})\t([1-9]\d{0,12})\t([1-9]\d{0,12})$/.exec(
          prices.slice(start, end),
        );
      check(values, "Invalid price row.");
      const [, pn, mrp, cost] = values,
        n = rateBucket(pn);
      if (!groups.has(n)) groups.set(n, Object.create(null));
      groups.get(n)[pn] = [+mrp / 100, +cost / 100];
      count++;
      start = end + 1;
    }
    check(
      count === a.count && count > 0 && count <= 350000 && a.total >= count,
      "Check revision totals.",
    );
    for (const [n, entries] of groups)
      sql.exec(
        "INSERT INTO rates VALUES(?,?,?)",
        batch.id,
        n,
        JSON.stringify(entries),
      );
    Object.assign(batch, { prices: true, count, skipped: a.total - count });
  } else {
    check(op === "product" || op === "upload", "Unsupported operation.");
    const manual = op === "product",
      rows = manual ? [a] : a.rows,
      seen = new Set();
    check(rows?.length && rows.length <= 10000);
    for (const x of rows) {
      const brand = canonical(x.b),
        num = str(x.pn, 80),
        partId = brand + "~" + num;
      if (
        !safeBrand(brand) ||
        !norm(num) ||
        /[|?~]/.test(num) ||
        seen.has(partId)
      )
        continue;
      const old = shop.raw(partId);
      check(!manual || !old || a.edit, "That part already exists.");
      const part = {
        id: partId,
        b: brand,
        pn: num,
        name: "",
        vehicle: "",
        mrp: 0,
        cost: 0,
        cat: 11,
        ...old,
      };
      const v = str(x.vehicle);
      part.name = (!manual && part.name) || str(x.name, 220) || part.name;
      if (!part.name) continue;
      if (manual) {
        part.vehicle = v;
        delete part.models;
        part.hidden = !!x.hidden;
      } else if (v) {
        part.models = [
          ...new Set(
            [
              part.vehicle,
              ...(part.models || []),
              v,
              ...(Array.isArray(x.models)
                ? x.models.map((s) => str(s, 100))
                : []),
            ].filter(Boolean),
          ),
        ];
        part.vehicle = part.vehicle || v;
      }
      if (Array.isArray(x.evidence))
        part.fit = [...(part.fit || []), ...x.evidence.slice(0, 500)];
      for (const key of ["mrp", "cost"])
        if (manual || +x[key] > 0) {
          const value = +x[key] || 0;
          check(value >= 0 && value < 1e9);
          if (key === "mrp" && part.mrp !== Math.round(value * 100) / 100) {
            delete part.listPrice;
            delete part.priceHigh;
            delete part.edition;
          }
          part[key] = Math.round(value * 100) / 100;
        }
      if (
        (manual || !old) &&
        Number.isInteger(+x.cat) &&
        +x.cat >= 0 &&
        +x.cat <= 11
      )
        part.cat = +x.cat;
      sql.exec(
        "INSERT OR REPLACE INTO edits VALUES(?,?,?)",
        partId,
        manual ? "manual" : batch.id,
        JSON.stringify(part),
      );
      if (shop.cache.size > 64) shop.cache.clear();
      remember(brand);
      seen.add(partId);
    }
    check(seen.size, "No valid products.");
    if (manual) return;
    Object.assign(batch, {
      kind: a.kind === "models" ? "Model catalogue" : "Products",
      count: seen.size,
      skipped: rows.length - seen.size,
      mapping: a.mapping,
      headers: a.headers,
    });
  }
  if (
    ["models", "prices", "refs"].includes(a.kind) &&
    Array.isArray(a.headers) &&
    JSON.stringify([a.headers, a.mapping, a.extras]).length < 12000
  ) {
    Object.assign(batch, {
      layout: a.kind,
      headers: a.headers,
      mapping: a.mapping,
      extras: a.extras,
    });
  }
  db.imports.unshift(batch);
}
