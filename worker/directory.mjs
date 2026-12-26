import { norm } from "../client/shop/lib/common.js";
import {
  idOf,
  words,
  codes,
  validRow,
  bucket,
  bins,
  size,
} from "../client/shop/lib/directory.js";
import { labels } from "./labels.mjs";
import { check } from "./commerce.mjs";
const json = JSON.stringify;
export function stage(shop, { gen, entries, total }) {
  check(shop.admin, "Access denied.", 403);
  check(
    /^[a-f0-9-]{36}$/.test(gen) &&
      Array.isArray(entries) &&
      entries.length > 0 &&
      entries.length <= 360 &&
      Number.isInteger(total) &&
      total > 0 &&
      total <= 100000,
  );
  check(
    !shop.store.one("SELECT k FROM directory WHERE gen=? AND k='info'", gen),
    "This catalogue has already been sealed.",
  );
  for (const [key, data] of entries) {
    check(/^[pi](0|[1-9]\d{0,4})$/.test(key));
    const i = +key.slice(1);
    let meta = { total };
    if (key[0] === "p") {
      check(
        Array.isArray(data) &&
          data.length === Math.min(size, total - i * size) &&
          data.length > 0,
      );
      const counts = {};
      let priced = 0;
      for (const [n, row] of data.entries()) {
        check(
          validRow(row) &&
            labels.includes(row[0]) &&
            (!n || idOf(row) > idOf(data[n - 1])),
          "Invalid product or unsupported catalogue brand.",
        );
        counts[row[0]] = (counts[row[0]] || 0) + 1;
        if (row[5] || row[6]) priced++;
      }
      Object.assign(meta, {
        start: idOf(data[0]),
        end: idOf(data.at(-1)),
        counts,
        priced,
      });
    } else {
      check(
        i < bins && data && typeof data === "object" && !Array.isArray(data),
      );
      for (const [term, list] of Object.entries(data))
        check(
          /^[bceprn]/.test(term) &&
            bucket(term) === key &&
            Array.isArray(list) &&
            list.every(
              (n, j) =>
                Number.isInteger(n) &&
                n >= 0 &&
                n < total &&
                (!j || n > list[j - 1]),
            ),
          "Invalid search index.",
        );
    }
    const value = json(data);
    check(value.length <= 800000);
    shop.sql.exec(
      "INSERT OR REPLACE INTO directory VALUES(?,?,?,?)",
      gen,
      key,
      value,
      json(meta),
    );
  }
  return { saved: entries.length };
}
export function seal(shop, { gen, total, priced }) {
  check(
    shop.admin &&
      typeof gen === "string" &&
      Number.isInteger(total) &&
      total > 0 &&
      total <= 100000,
  );
  const pages = Math.ceil(total / size);
  const records = new Map(
    Array.from(
      shop.sql.exec("SELECT k,meta FROM directory WHERE gen=?", gen),
      (r) => [r.k, JSON.parse(r.meta)],
    ),
  );
  check(
    records.size === pages + bins,
    "Incomplete or previously published catalogue.",
  );
  const info = { starts: [], total, priced: 0, counts: {} };
  let end = "";
  for (const k of ["p", "i"])
    for (let i = 0; i < (k === "p" ? pages : bins); i++) {
      const page = records.get(k + i);
      check(page?.total === total, "Missing catalogue block.");
      if (k === "p") {
        check(page.start > end, "Catalogue must be in part number order.");
        info.starts.push(page.start);
        end = page.end;
        info.priced += page.priced;
        for (const [b, n] of Object.entries(page.counts))
          info.counts[b] = (info.counts[b] || 0) + n;
      }
    }
  check(
    info.priced === priced &&
      Object.values(info.counts).reduce((a, b) => a + b, 0) === total,
  );
  shop.sql.exec(
    "INSERT INTO directory VALUES(?, 'info',?,'{}')",
    gen,
    json(info),
  );
  return {
    kind: "Search catalogue",
    file: "Public parts · " + Object.keys(info.counts).length + " brands",
    count: total,
    priced,
    directory: gen,
  };
}

export class Directory {
  constructor(store, gen, browseRows = new Map()) {
    this.browseRows = browseRows;
    this.store = store;
    this.gen = gen;
    this.cache = new Map();
    const info = gen ? this.read("info") : null;
    this.starts = info?.starts || [];
    this.counts = info?.counts || {};
    this.total = info?.total || 0;
  }
  read(k) {
    if (!this.cache.has(k)) {
      const entry = this.store.one(
        "SELECT data FROM directory WHERE gen=? AND k=?",
        this.gen,
        k,
      );
      if (!entry) throw Error("Catalogue block unavailable");
      this.cache.set(k, JSON.parse(entry.data));
    }
    return this.cache.get(k);
  }
  row(n) {
    return this.read("p" + Math.floor(n / size))[n % size];
  }
  owns(b) {
    return Object.hasOwn(this.counts, b);
  }
  get(id) {
    let lo = 0,
      hi = this.starts.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.starts[mid] <= id) lo = mid + 1;
      else hi = mid;
    }
    if (!lo) return null;
    const row = this.read("p" + (lo - 1)).find((r) => idOf(r) === id);
    if (!row) return null;
    const [
      b,
      pn,
      name,
      catalogueDetail,
      edition,
      mrp,
      listPrice,
      priceHigh,
      ,
      cat,
    ] = row;
    return {
      id,
      b,
      pn,
      name,
      catalogueDetail,
      edition,
      mrp,
      listPrice,
      priceHigh,
      cat,
      vehicle: "",
      cost: 0,
    };
  }
  list(key) {
    return this.read(bucket(key))[key] || [];
  }
  *find({ q, brand, vehicle, cat, exclude }) {
    if (!this.gen || (brand && !this.owns(brand))) return;
    const term = norm(q),
      tokens = words(q),
      required = [];
    if (brand) required.push("b" + brand);
    if (cat !== "") required.push("c" + cat);
    if (vehicle) required.push("n" + norm(vehicle).slice(0, 4));
    const seen = new Set();
    const dir = this;
    function* matches(keys, predicate = () => true) {
      const sets = [...new Set([...keys, ...required])]
        .map((k) => dir.list(k))
        .sort((a, b) => a.length - b.length);
      const first = sets.shift(),
        rest = sets.map((s) => new Set(s));
      for (let j = 0; j < (first?.length ?? dir.total); j++) {
        const n = first ? first[j] : j;
        if (seen.has(n) || rest.some((set) => !set.has(n))) continue;
        // Cache only ID, brand and category for previously visited positions.
        // Deep pages can then skip earlier rows without reading their prices.
        if (!term && !vehicle && dir.browseRows.has(n)) {
          const [id, b, c] = dir.browseRows.get(n);
          if (!exclude.has(id) && (!brand || b === brand) && (cat === "" || c === +cat)) {
            seen.add(n);
            yield id;
          }
          continue;
        }
        const row = dir.row(n),
          id = idOf(row);
        if (!term && !vehicle && dir.browseRows.size < 60000)
          dir.browseRows.set(n, [id, row[0], row[9]]);
        if (
          exclude.has(id) ||
          (brand && brand !== row[0]) ||
          (cat !== "" && row[9] !== +cat)
        )
          continue;
        if (vehicle && !norm(row[2] + " " + row[3]).includes(norm(vehicle)))
          continue;
        if (!predicate(row)) continue;
        seen.add(n);
        yield id;
      }
    }
    if (!term) {
      yield* matches([]);
      return;
    }
    yield* matches(["e" + term]);
    yield* matches(["r" + term]);
    if (term.length < 2) return;
    if (/\d/.test(term) || tokens.length === 1)
      yield* matches(["p" + term.slice(0, 5)], (row) =>
        codes(row).some((c) => c.startsWith(term)),
      );
    const keys = tokens
      .filter((t) => t.length >= 2)
      .map((t) => "n" + t.slice(0, 4));
    if (keys.length)
      yield* matches(keys, (row) => {
        const hay = row.slice(0, 4).join(" ").toUpperCase();
        return tokens.every((t) => hay.includes(t));
      });
  }
}
