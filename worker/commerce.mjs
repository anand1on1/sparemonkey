import {comparisons} from "./comparisons.mjs";
import {initAlerts,enqueue} from "./notifications.mjs";
import {loadTrucks, stageTrucks, publishTrucks} from "./trucks.mjs";
import {
  refKey,
  makes,
  names,
  brandCode,
  norm,
  tidy,
  regions,
  brandDiscount,
  vendorNames,
  price,
  netPrice,
  todayIndia,
  enquiryRate,
  valid,
  defaults,
  covers,
} from "../client/shop/lib/common.js";
import { loadTata, publish } from "./tata.mjs";
import { Directory, stage } from "./directory.mjs";
import { labels } from "./labels.mjs";
import { Exchange } from "./exchange.mjs";
import { manage } from "./manage.mjs";
export function check(ok, msg = "Please check the details.", status = 400) {
  if (!ok) throw Object.assign(Error(msg), { status });
}
export const str = (v, n = 120) => tidy(v).slice(0, n);
export const uuid = () => crypto.randomUUID();
const parse = JSON.parse,
  enc = JSON.stringify;
const fields = (obj, keys) =>
  Object.fromEntries(
    keys
      .split(" ")
      .filter((k) => Object.hasOwn(obj, k))
      .map((k) => [k, obj[k]]),
  );
const personal = "region garage saved cart tier profile";
const pubTicket = (t) =>
  fields(
    t,
    "id status total who lines region history at message terms expires tracking reason reference",
  );
const profile = (a) => ({
  name: str(a.name),
  mobile: str(a.mobile, 15),
  pin: str(a.pin, 6),
  business: str(a.business),
  address: str(a.address, 280),
});
export function quote(db, p, o, d) {
  const r = db.rules.find((r) => r.id === o.rule);
  if (
    !r ||
    !covers(r, db.region) ||
    r.b !== p.b ||
    (r.basis === "Net" && r.pn !== p.pn) ||
    !valid(r.expires) ||
    !valid(o.expires) ||
    o.qty <= 0 ||
    p.mrp !== o.base ||
    p.cost !== o.cost ||
    r.revision !== o.revision
  )
    return;
  const rule = { ...r },
    tier = db.tier === "Trade" ? "trade" : "retail";
  if (d && rule[tier] <= d.off) {
    if (!vendorNames(db, d).map(norm).includes(norm(r.vendor))) return;
    rule[tier] = d.off;
  }
  const calc = price(p, rule, tier === "trade");
  if (!(calc.sell > 0 && calc.cost > 0 && calc.margin >= db.minMargin)) return;
  return {
    sale: calc.sell,
    stock: o.qty,
    ship: o.ship,
    dispatch: o.dispatch,
    off: rule[tier],
    offerId: r.id,
    quote: calc,
  };
}
const transitions = {
  "Enquiry received": ["Checking stock", "Quote ready", "Cancelled"],
  "Checking stock": ["Quote ready", "Cancelled"],
  "Quote ready": ["Order placed", "Checking stock", "Cancelled", "Quote ready"],
  "Order placed": ["Dispatched", "Cancelled"],
  Dispatched: ["Delivered"],
  Delivered: ["Return requested"],
  "Return requested": ["Return approved", "Return declined"],
  "Return approved": ["Returned"],
  Returned: ["Refund recorded"],
};
function init(store) {
  const { sql } = store;
  sql.exec(
    "CREATE TABLE IF NOT EXISTS shop (id INTEGER PRIMARY KEY,base TEXT,live TEXT,revision INTEGER, data TEXT)",
  );
  sql.exec(
    "CREATE TABLE IF NOT EXISTS buyers (id TEXT PRIMARY KEY,rev INTEGER,data TEXT,updated INTEGER)",
  );
  sql.exec(
    "CREATE TABLE IF NOT EXISTS tickets (id TEXT PRIMARY KEY,buyer TEXT,created INTEGER,data TEXT)",
  );
  sql.exec(
    "CREATE INDEX IF NOT EXISTS buyer_tickets ON tickets (buyer,created DESC)",
  );
  sql.exec(
    "CREATE TABLE IF NOT EXISTS edits (id TEXT,batch TEXT,data TEXT,PRIMARY KEY(id,batch))",
  );
  sql.exec(
    "CREATE TABLE IF NOT EXISTS rates (batch TEXT,n INTEGER,data TEXT,PRIMARY KEY(batch,n))",
  );
  sql.exec(
    "CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY,until INTEGER,n INTEGER)",
  );
  sql.exec(
    "CREATE TABLE IF NOT EXISTS directory(gen TEXT,k TEXT,data TEXT,meta TEXT, PRIMARY KEY(gen,k))",
  );
  if (store.one("SELECT id FROM shop WHERE id=1")) return;
  const ready = store.status().filter((s) => s.ready);
  const base = ready.find((s) => s.kind === "base"),
    live = ready.find((s) => s.kind === "live");
  check(
    base && live && ready.length === 2,
    "Awaiting verified migration.",
    503,
  );
  check(
    live.counts.active === 0 &&
      live.counts.prices === 0 &&
      live.counts.changes === 0,
    "Additional import mapping required",
    503,
  );
  const [, revision, data] = store.record(live.gen, "config/0")[0];
  for (const t of ["shoppers", "tickets"]) {
    for (let n = 0; n < Math.ceil(live.counts[t] / 64); n++)
      for (const row of store.record(live.gen, t + "/" + n))
        sql.exec(
          t === "shoppers"
            ? "INSERT INTO buyers VALUES(?,?,?,?)"
            : "INSERT INTO tickets VALUES(?,?,?,?)",
          ...row,
        );
  }
  sql.exec(
    "INSERT INTO shop VALUES(1,?,?,?,?)",
    base.gen,
    live.gen,
    revision,
    data,
  );
}
const cleanName = (name) => name.replace(/\s*\(SUPPLIER\b[^)]*\)/gi, "");
export class Commerce {
  constructor(store) {
    this.store = store;
    initAlerts(store);
    this.exchange = new Exchange(store);
    this.sql = store.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS references_data(batch TEXT,n INTEGER,data TEXT,PRIMARY KEY(batch,n))",
    );
    this.sql.exec("CREATE TABLE IF NOT EXISTS tata_lcv(k TEXT PRIMARY KEY,v TEXT NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS tata_trucks(k TEXT PRIMARY KEY,v TEXT NOT NULL)");
    this.manual = undefined;
    store.storage.transactionSync(() => init(store));
    this.catalogueCache = null;
  }
  setup(user, admin, region, sessionOnly = false) {
    const state = this.store.one("SELECT * FROM shop WHERE id=1");
    const buyer = user
      ? this.store.one(
          "SELECT * FROM buyers WHERE id=? AND updated>?",
          user,
          Math.floor(Date.now() / 1000) - 2592000,
        )
      : null;
    this.user = user;
    this.admin = admin;
    this.rev = state.revision;
    this.personalRev = buyer?.rev || 0;
    this.version = this.rev + "/" + this.personalRev;
    this.base = state.base;
    this.db = {
      ...structuredClone(defaults),
      ...parse(state.data),
      ...fields(parse(buyer?.data || "{}"), personal),
    };
    if (region !== undefined)
      this.db.region = regions.includes(region) ? region : "";
    if (sessionOnly) return;
    if (this.manual === undefined) this.manual = loadTata(this.store);
    if (this.trucks === undefined) this.trucks = loadTrucks(this.store);
    const brandKeys = new Set(
      [...this.db.brands, ...Object.values(makes)].map(norm),
    );
    this.db.brands = [
      ...this.db.brands,
      ...labels.filter((b) => !brandKeys.has(norm(b))),
    ];
    if (Array.isArray(this.db.offers)) this.db.offers = {};
    if (Array.isArray(this.db.decisions)) this.db.decisions = {};
    // Only share immutable catalogue inputs. Buyer/region, prices, offers,
    // visibility, admin rights and the active configuration stay request-local.
    const cached = this.catalogueCache;
    const reuse = cached?.revision === this.rev && cached.base === this.base;
    this.summary = reuse ? cached.summary : this.store.record(this.base, "catalogue/summary");
    this.cache = new Map();
    this.overrides = new Map();
    const enabled = this.db.imports.filter((i) => i.enabled);
    this.directory = new Directory(
      this.store,
      enabled.find((i) => i.directory)?.directory,
      reuse ? cached.directoryRows : new Map(),
    );
    const today = todayIndia();
    const latest = enabled.find((i) => i.prices);
    this.priceLists = enabled.filter(
      (i) =>
        i === latest ||
        (i.multirates && (!i.effective || i.effective <= today)),
    );
    this.reviewCache = null;
    this.rateCache = new Map();
    if (reuse) {
      this.overrides = cached.overrides;
      return;
    }
    // One ordered pass across edits, instead of scanning all rows per batch.
    const priority = new Map([...enabled.map(i => i.id).reverse(), "manual"].map((id, i) => [id, i]));
    const buckets = Array.from(priority, () => []);
    for (const row of this.sql.exec("SELECT id,batch,data FROM edits"))
      if (priority.has(row.batch)) buckets[priority.get(row.batch)].push(row);
    for (const rows of buckets)
      for (const row of rows) this.overrides.set(row.id, parse(row.data));
    this.catalogueCache = {
      base: this.base,
      revision: this.rev,
      overrides: this.overrides,
      summary: this.summary,
      originals: new Map(),
      directoryRows: this.directory.browseRows,
      skippedBlocks: new Map(),
    };
  }
  original(id) {
    // Keep only the two fields needed to adjust totals and sitemaps.
    const originals = this.catalogueCache.originals;
    if (!originals.has(id)) {
      const p = this.basePart(id);
      originals.set(id, p ? { b: p.b, vehicle: p.vehicle } : null);
      if (this.cache.size > 64) this.cache.clear();
    }
    return originals.get(id);
  }
  getReview() {
    if (this.reviewCache) return this.reviewCache;
    if (this.catalogueCache.revision === this.rev && this.catalogueCache.review)
      return this.catalogueCache.review;
    const r = { ...this.store.record(this.base, "catalogue/reviewSource") };
    r.catalogueTotal =
      Object.values(this.summary.brands || {}).reduce((a, b) => a + b, 0) +
      this.directory.total + (this.truckIndex()?.ids.length || 0) + (this.manual?.visible(this.overrides).length || 0);
    for (const [id, p] of this.overrides) {
      if (this.original(id)) r.catalogueTotal--;
      if (!p.hidden) r.catalogueTotal++;
    }
    r.links = [
      ...this.db.imports
        .filter((i) => i.enabled)
        .flatMap((i) =>
          i.pairs
            ? Array.from(
                this.sql.exec(
                  "SELECT data FROM references_data WHERE batch=? ORDER BY n",
                  i.id,
                ),
                (x) => parse(x.data),
              ).flat()
            : i.references || [],
        ),
      ...r.links,
    ];
    r.links = Array.from(new Map(r.links.map((l) => [refKey(l), l])).values());
    if (this.catalogueCache.revision === this.rev) this.catalogueCache.review = r;
    return (this.reviewCache = r);
  }
  managerTicket(t) {
    if (t.market) {
      const row = this.store.one(
        "SELECT reply FROM sale_requests WHERE ticket=?",
        t.id,
      );
      if (row?.reply) t.vendorRate = parse(row.reply);
    }
    return t;
  }
  snapshot() {
    const db = this.admin ? { ...this.db } : fields(this.db, personal);
    const tickets = this.admin
      ? this.sql.exec(
          "SELECT data FROM tickets ORDER BY created DESC LIMIT 500",
        )
      : this.sql.exec(
          "SELECT data FROM tickets WHERE buyer=? ORDER BY created DESC LIMIT 100",
          this.user,
        );
    db.manager = this.admin;
    db.tickets = Array.from(tickets, (r) =>
      this.admin ? this.managerTicket(parse(r.data)) : pubTicket(parse(r.data)),
    );
    return {
      db,
      v: this.version,
      ...(this.admin ? { review: this.getReview() } : {}),
    };
  }
  basePart(id) {
    if (this.directory.owns(id.split("~", 1)[0])) return this.directory.get(id);
    const { starts } = this.summary;
    let lo = 0,
      hi = starts.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (starts[mid] <= id) lo = mid + 1;
      else hi = mid;
    }
    if (!lo) return null;
    const n = lo - 1;
    if (!this.cache.has(n))
      this.cache.set(n, this.store.record(this.base, "parts/" + n));
    const row = this.cache.get(n).find((p) => p[0] === id);
    if (!row) return null;
    const [
      ,
      b,
      pn,
      name,
      cat,
      mrp,
      cost,
      vehicle,
      ,
      extra,
      moq,
      source,
      other,
      fit,
    ] = row;
    return {
      id,
      b,
      pn,
      name,
      cat,
      mrp: mrp / 100,
      cost: cost / 100,
      vehicle,
      extra,
      moq,
      row: source,
      ...parse(other || "{}"),
      fit: parse(fit || "[]"),
    };
  }
  truckIndex() {
    return this.trucks?.index(this.overrides,this.catalogueCache);
  }
  raw(id) {
    return this.overrides.get(id) || this.manual?.fallback(id) || this.trucks?.fallback(id) || this.basePart(id);
  }
  part(id, privateFields = false, full = false) {
    const p0 = this.raw(id);
    if (!p0 || (p0.hidden && !privateFields)) return null;
    const p = { ...p0 };
    for (const batch of this.priceLists) {
      if (batch.prices ? p.b !== "T" : !batch.brands.includes(p.b)) continue;
      const key = batch.prices ? p.pn : id,
        n = rateBucket(key),
        cacheKey = batch.id + ":" + n;
      if (!this.rateCache.has(cacheKey)) {
        const row = this.store.one(
          "SELECT data FROM rates WHERE batch=? AND n=?",
          batch.id,
          n,
        );
        this.rateCache.set(cacheKey, row ? parse(row.data) : {});
      }
      const values = this.rateCache.get(cacheKey)[key];
      if (Array.isArray(values)) {
        p.mrp = values[0];
        delete p.listPrice;
        delete p.priceHigh;
        delete p.edition;
        if (values[1] != null) p.cost = values[1];
        break;
      }
    }
    const d = brandDiscount(this.db, p.b),
      rate = enquiryRate(this.db, p.b);
    const stock = (this.db.offers[id] || [])
      .map((o) => quote(this.db, p, o, d))
      .filter(Boolean)
      .sort((a, b) => a.sale + a.ship - b.sale - b.ship)[0];
    if (stock) Object.assign(p, stock);
    if (d && d.off >= Math.max(stock?.off || 0, rate)) {
      p.discount = d.off;
      p.discountId = d.id;
      if (!stock) p.onRequest = d.off;
    } else if (rate > (stock?.off || 0)) p.onRequest = rate;
    if (p.onRequest && p.mrp) p.estimate = netPrice(p.mrp, p.onRequest);
    if (full) {
      const manual = this.manual?.details(id);
      if (manual) p.manual = manual;
      const truckFit = this.trucks?.details(id);
      if (truckFit) p.truckFit = truckFit;
      p.links = comparisons(this,p.pn,p.b).map(({b,pn,check})=>({b,pn,...(check ? {check:true} : {})}));
    }
    if (privateFields) return p;
    p.name = cleanName(p.name);
    return fields(
      p,
      "id b pn name cat mrp catalogueDetail edition listPrice priceHigh vehicle models moq sale stock ship dispatch off discount onRequest estimate" +
        (full ? " links manual truckFit" : ""),
    );
  }
  brands() {
    const counts = { ...this.summary.brands, ...this.directory.counts },
      vehicles = { ...this.summary.vehicles };
    if (this.trucks) counts.T = (counts.T || 0) + this.truckIndex().ids.length;
    if (this.manual) counts.T = (counts.T || 0) + this.manual.visible(this.overrides).length;
    for (const [id, p] of this.overrides) {
      const old = this.original(id);
      if (old) {
        counts[old.b]--;
        if (old.vehicle) vehicles[old.vehicle]--;
      }
      if (!p.hidden) {
        counts[p.b] = (counts[p.b] || 0) + 1;
        for (const v of new Set([p.vehicle, ...(p.models || [])]))
          if (v) vehicles[v] = (vehicles[v] || 0) + 1;
      }
    }
    const list = [],
      styles = this.exchange.style();
    const featured = ["Bosch", "Eicher", "Mahindra", "SKF"];
    const rank = (b) =>
      Object.hasOwn(styles, b)
        ? styles[b].priority
        : counts[b]
          ? 0
          : featured.includes(b)
            ? 0
            : -1;
    for (const b of new Set([
      ...Object.keys(counts),
      ...Object.keys(styles).filter((b) => Object.hasOwn(makes, b)),
      ...this.db.brands,
      ...this.db.discounts.map((x) => x.b),
    ])) {
      const discount = brandDiscount(this.db, b)?.off || 0,
        rate = enquiryRate(this.db, b);
      if (styles[b]?.hidden && !this.admin) continue;
      list.push({
        b,
        image: styles[b]?.image || "",
        discount,
        onRequest: rate > discount,
        off: Math.max(discount, rate),
      });
    }
    return {
      counts,
      ...(this.trucks ? {tataTrucks:this.truckIndex().models} : {}),
      ...(this.manual ? {
        tataLCV:true,
        tataModels:this.catalogueCache.tataModels ??= this.manual.modelIndex(this.overrides),
      } : {}),
      vehicles: Object.entries(vehicles).filter(([, n]) => n > 0),
      list: list.sort(
        (a, b) =>
          rank(b.b) - rank(a.b) ||
          b.off - a.off ||
          (counts[b.b] || 0) - (counts[a.b] || 0) ||
          names(a.b).localeCompare(names(b.b)),
      ),
      region: this.db.region,
    };
  }
  search(p) {
    let { brand = "", vehicle = "", cat = "" } = p,
      q = str(p.q, 90)
        .toUpperCase()
        .replace(/^(?:OEM|PART NUMBER|PART NO\.?|P\/N)\s*[:#-]?\s+/, "")
        .replace(/BHARAT[ -]BENZ/g, "BHARATBENZ")
        .replace(/ALTERANTOR/g, "ALTERNATOR");
    if (
      brand &&
      (q === brand.toUpperCase() || q.startsWith(brand.toUpperCase() + " "))
    )
      q = q.slice(brand.length).trim();
    if (!brand) {
      const candidate = [...this.db.brands]
        .sort((a, b) => b.length - a.length)
        .find(
          (b) => q === b.toUpperCase() || q.startsWith(b.toUpperCase() + " "),
        );
      if (candidate) {
        brand = candidate;
        q = q.slice(candidate.length).trim();
      }
    }
    const original = q;
    const tokens = q.split(/\s+/).filter(Boolean),
      words = [];
    for (let word of tokens) {
      const b = {
        TATA: "T",
        BHARATBENZ: "B",
        SETCO: "S",
        LIPE: "S",
        FLEETGUARD: "F",
        FG: "F",
        WABCO: "W",
      }[word];
      if (b && !brand) {
        brand = b;
        continue;
      }
      if (
        Object.hasOwn(this.summary.vehicles, word) &&
        !vehicle &&
        !this.directory.owns(brand)
      ) {
        vehicle = word;
        continue;
      }
      if (["SPARE", "PARTS", "PART", "FOR", "MOTORS"].includes(word)) continue;
      words.push(
        word.replace(/^(FILTER|BRAKE|SHOCK|PISTON|ALTERNATOR|PLATE)S$/, "$1"),
      );
    }
    q = words.join(" ");
    const pinned = p.brand;
    const front = new Set();
    // A reference is useful even if the other number has no item for sale.
    // Return it independently of the product list, with both brands intact.
    let refs=[];
    if (!+p.page && !vehicle && cat==="" && /[0-9]/.test(q)) {
      refs=comparisons(this,q,brand);
      if(!refs.length&&!brand&&words.length>1){
        const split=words.findIndex(w=>/[0-9]/.test(w));
        if(split>0)refs=comparisons(this,words.slice(split).join(""),words.slice(0,split).join(" "));
      }
    }
    const extraRefs=refs.length?{comparisons:refs}:{};
    const match = (p, source = "") =>
      p &&
      (this.admin || !p.hidden) &&
      (!brand || brand === p.b || (!pinned && source === brand)) &&
      (cat === "" || p.cat === +cat) &&
      (!vehicle || p.vehicle === vehicle || p.models?.includes(vehicle));
    if (q && norm(q)) {
      const code = norm(q);
      if (/\d/.test(q))
        for (const b of [
          ...Object.keys(this.summary.brands),
          ...this.db.brands.filter((b) => !this.directory.owns(b)),
        ]) {
          const id = b + "~" + q;
          if (match(this.raw(id))) front.add(id);
        }
      for (const edge of this.getReview().links) {
        if (this.db.decisions[refKey(edge)] !== "Approved") continue;
        const id =
          norm(edge[2]) === code
            ? (edge[5] || "T") + "~" + edge[1]
            : norm(edge[1]) === code
              ? brandCode(edge[0]) + "~" + edge[2]
              : "";
        if (
          id &&
          match(
            this.raw(id),
            norm(edge[2]) === code ? brandCode(edge[0]) : edge[5] || "T",
          )
        )
          front.add(id);
      }
    }
    for (const [id, p] of this.overrides)
      if (
        match(p) &&
        words.every((w) =>
          norm(
            p.pn +
              p.name +
              names(p.b) +
              (p.vehicle || "") +
              (p.models || []).join(" "),
          ).includes(norm(w)),
        )
      )
        front.add(id);
    const includeTrucks = this.trucks && (!brand || brand === "T") && !vehicle;
    if (includeTrucks && q && norm(q)) {
      const exact = "T~" + norm(q);
      if (this.trucks.byId.has(exact) && match(this.raw(exact))) front.add(exact);
      for (const id of this.trucks.matches(words.map(norm).filter(Boolean),cat,this.overrides)) front.add(id);
    }
    const includeManual = this.manual && (!brand || brand === "T") && !vehicle;
    if (includeManual && q && norm(q)) {
      const exact = "T~" + norm(q);
      if (this.manual.byId.has(exact) && match(this.raw(exact))) front.add(exact);
      for (const id of this.manual.matches(words.map(norm).filter(Boolean), cat, this.overrides)) front.add(id);
    }
    const page = Math.min(50000, Math.max(0, Math.floor(+p.page || 0)));
    const limit = page * 12 + 13,
      exclude = new Set([...front, ...this.overrides.keys()]);
    const all = !q && !vehicle && !brand && cat === "";
    // A fitment page must not treat a number in a supplier description as a model mapping.
    const supplement = p.vehicle && p.fit === "listed" ? [] : this.directory.find({
      q: !p.vehicle && vehicle ? original : q,
      brand,
      vehicle: p.vehicle || "",
      cat,
      exclude,
    });
    if (!all)
      for (const id of supplement) {
        front.add(id);
        if (front.size >= limit) break;
      }
    if (front.size >= limit || this.directory.owns(brand)) {
      const items = [...front].slice(page * 12, limit);
      return {
        list: items
          .slice(0, 12)
          .map((id) => this.part(id, this.admin))
          .filter(Boolean),
        ...extraRefs,
        more: items.length > 12,
      };
    }
    const ids = this.store.find(this.base, {
      after: (includeManual || includeTrucks) && !q
        ? [...(all ? supplement : []), ...(includeManual ? this.manual.matches([],cat,this.overrides) : []),
           ...(includeTrucks ? this.trucks.matches([],cat,this.overrides) : [])]
        : all ? supplement : null,
      q,
      brand,
      vehicle,
      cat,
      page,
      // Supplemental brands have disjoint IDs. Only base matches and overrides
      // need exclusion when paging through the base index.
      exclude,
      before: [...front],
    }, q ? null : this.catalogueCache.skippedBlocks);
    return {
      list: ids.list.map((r) => this.part(r.id, this.admin)).filter(Boolean),
      ...extraRefs,
      more: ids.more,
    };
  }
  sitemap(page) {
    const width = 32,
      widthExtra = width * this.summary.size,
      basePages = Math.ceil(this.summary.starts.length / width);
    const extra = Array.from(this.overrides)
      .filter(([id, p]) => !p.hidden && !this.original(id))
      .map(([id]) => id)
      .sort();
    const prior = basePages + Math.ceil(extra.length / widthExtra),
      pages = prior + Math.ceil(this.directory.starts.length / width),
      ids = [];
    if (Number.isInteger(page) && page > 0 && page <= pages) {
      if (page <= basePages) {
        for (
          let n = (page - 1) * width;
          n < Math.min(page * width, this.summary.starts.length);
          n++
        ) {
          for (const [id] of this.store.record(this.base, "parts/" + n)) {
            if (!this.overrides.get(id)?.hidden) ids.push(id);
          }
        }
      } else if (page > prior) {
        for (
          let i = (page - prior - 1) * width;
          i < Math.min((page - prior) * width, this.directory.starts.length);
          i++
        ) {
          for (const [b, pn] of this.directory.read("p" + i)) {
            const id = b + "~" + pn;
            if (!this.overrides.get(id)?.hidden) ids.push(id);
          }
        }
      } else
        ids.push(
          ...extra.slice(
            (page - basePages - 1) * widthExtra,
            (page - basePages) * widthExtra,
          ),
        );
    }
    return { pages, ids, ...(this.trucks && !page ? {truckMaps:this.truckIndex().maps} : {}), ...(this.manual && !page ? {tataLCV:true} : {}) };
  }
  read(p) {
    switch (p.op || "") {
      case "truckStatus":
        check(this.admin, "Access denied.", 403);
        return {version:this.version, release:this.trucks?.stats||null};
      case "tataTrucks":
        return this.trucks?.browse(p,this.overrides,this.catalogueCache) || null;
      case "tataLCV":
        return this.manual?.browse(p, this.overrides) || null;
      case "tataStatus":
        check(this.admin, "Access denied.", 403);
        return {version:this.version, release:this.manual?.stats||null};
      case "map":
        return this.sitemap(+p.page);
      case "state":
        return this.snapshot();
      case "version":
        return { v: this.version, day: todayIndia() };
      case "brands":
        return this.brands();
      case "one":
        return { item: this.part(str(p.id, 150), this.admin, true) };
      case "items":
        return {
          list: String(p.ids || "")
            .split("|")
            .filter(Boolean)
            .slice(0, 100)
            .map((id) => this.part(id, this.admin))
            .filter(Boolean),
        };
      case "":
        return this.search(p);
      default:
        check(false, "Unknown operation.", 404);
    }
  }

  submit(a) {
    const db = this.db,
      who = profile(a),
      order = a.mode === "order";
    check(
      who.name &&
        /^[6-9]\d{9}$/.test(who.mobile) &&
        /^[1-9]\d{5}$/.test(who.pin),
      "Check your name, mobile and PIN.",
    );
    check(
      a.region === db.region &&
        (order || a.mode === "enquiry") &&
        Array.isArray(a.lines) &&
        a.lines.length &&
        a.lines.length <= 100,
    );
    const lines = [],
      routing = [],
      reservations = [];
    let total = 0;
    for (const entry of a.lines) {
      const id = str(entry.id, 150),
        qty = +entry.qty;
      check(Number.isInteger(qty) && qty > 0 && qty < 1000);
      const p = id ? this.part(id, true) : null,
        pn = p?.pn || str(entry.pn, 80);
      check(pn && (!id || (p && !p.hidden)), "Part unavailable.");
      const line = {
        id,
        pn,
        b: p?.b || "",
        vehicle: p?.vehicle || "",
        name: cleanName(p?.name || "Part identification"),
        qty,
      };
      if (p?.discountId) {
        const d = db.discounts.find((d) => d.id === p.discountId);
        routing.push({
          line: lines.length,
          discountId: d.id,
          off: d.off,
          brand: d.b,
          vendors: vendorNames(db, d),
        });
        Object.assign(line, {
          discount: p.discount,
          unit: netPrice(p.mrp, p.discount),
        });
      }
      if (order) {
        check(
          who.address &&
            p?.sale > 0 &&
            p.stock >= qty &&
            entry.sale === p.sale &&
            entry.ship === p.ship,
          "Verify price, stock and delivery address.",
        );
        const stock = db.offers[id].find((o) => o.rule === p.offerId);
        stock.qty -= qty;
        reservations.push({
          id,
          qty,
          batch: stock.batch,
          rule: stock.rule,
          revision: stock.revision,
        });
        Object.assign(line, { sale: p.sale, ship: p.ship });
        total += qty * p.sale + p.ship;
      } else if (p?.onRequest) line.onRequest = p.onRequest;
      lines.push(line);
    }
    if (a.fromCart)
      db.cart = db.cart.filter((c) => !lines.some((l) => l.id === c.id));
    db.profile = who;
    const at = Date.now(),
      id = "SB-" + uuid().replaceAll("-", "").slice(0, 14).toUpperCase(),
      status = order ? "Order placed" : "Enquiry received";
    const ticket = {
      id,
      status,
      total: Math.round(total * 100) / 100,
      who,
      lines,
      region: db.region,
      routing,
      reservations,
      history: [[status, at]],
      at,
      message: str(a.message, 600),
    };
    if (a.listing) this.exchange.submit(ticket, a);
    this.sql.exec(
      "INSERT INTO tickets VALUES(?,?,?,?)",
      id,
      this.user,
      at,
      enc(ticket),
    );
    enqueue(this.store,ticket.id,ticket.at);
  }
  update(a) {
    const record = this.store.one(
      "SELECT * FROM tickets WHERE id=?",
      str(a.id),
    );
    check(
      record && (this.admin || record.buyer === this.user),
      "Request unavailable.",
      404,
    );
    const t = parse(record.data),
      old = t.status,
      next = a.status;
    check(
      transitions[old]?.includes(next),
      "Refresh the request to see its current status.",
    );
    check(
      this.admin ||
        ["Order placed", "Cancelled", "Return requested"].includes(next) ||
        (old === "Quote ready" && next === "Checking stock"),
      "Access denied.",
      403,
    );
    if (this.admin && ["Checking stock", "Quote ready"].includes(next)) {
      const assigned = [];
      for (const group of t.routing || []) {
        const vendor = str(
          a["vendor_" + group.discountId] || a.vendor || group.assigned,
        );
        check(group.vendors.includes(vendor), "Select an assigned vendor.");
        assigned.push(vendor);
        group.assigned = vendor;
      }
      t.vendor = assigned.length
        ? [...new Set(assigned)].join(", ")
        : str(a.vendor);
      check(t.vendor, "Choose a vendor.");
      if (next === "Checking stock") t.notes = str(a.notes, 300);
      else {
        const total = +a.total,
          cost = +a.cost,
          terms = str(a.terms, 500);
        check(
          cost > 0 &&
            total > 0 &&
            total < 1e9 &&
            (100 * (total - cost)) / total >= this.db.minMargin &&
            terms &&
            valid(a.expires),
          "Check the minimum margin, amount, expiry and terms.",
        );
        Object.assign(t, { total, cost, terms, expires: a.expires });
      }
    }
    if (next === "Order placed") {
      check(valid(t.expires) && str(a.address), "Check expiry and address.");
      t.who.address = str(a.address, 280);
    }
    const field = {
      Dispatched: "tracking",
      "Return requested": "reason",
      "Refund recorded": "reference",
    }[next];
    if (field) {
      t[field] = str(a[field], 300);
      check(t[field]);
    }
    if (next === "Cancelled" && old === "Order placed")
      for (const l of t.reservations || []) {
        const o = this.db.offers[l.id]?.find((o) => o.batch === l.batch);
        if (o) o.qty += l.qty;
      }
    this.exchange.transition(t, next);
    t.status = next;
    t.history.push([next, Date.now()]);
    this.sql.exec("UPDATE tickets SET data=? WHERE id=?", enc(t), t.id);
    if (!this.admin && old === "Quote ready" &&
        (next === "Order placed" || next === "Checking stock")) {
      enqueue(this.store,t.id,t.history.at(-1)[1],t.history.length-1);
    }
  }
  write({ op, data: a, version }, client) {
    check(a && typeof a === "object" && typeof op === "string");
    check(this.user || this.admin, "Invalid session.", 403);
    const db = this.db;
    const global = this.admin || ["create", "update"].includes(op);
    check(
      version === this.version ||
        (!global && String(version).split("/")[1] === String(this.personalRev)),
      "The shop changed. Refresh and try again.",
      409,
    );
    if (!this.admin) {
      const now = Math.floor(Date.now() / 1000),
        key = client + ":" + (op === "create" ? "create" : "write");
      this.sql.exec("DELETE FROM limits WHERE until<?", now);
      this.sql.exec(
        "INSERT INTO limits VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET n=n+1",
        key,
        now + 300,
      );
      check(
        this.store.one("SELECT n FROM limits WHERE k=?", key).n <=
          (op === "create" ? 40 : 450),
        "Please wait before trying again.",
        429,
      );
    }
    if (this.admin && op === "stageTrucks") return stageTrucks(this,a);
    if (this.admin && op === "publishTrucks") return publishTrucks(this,a);
    if (this.admin && op === "publishTata") return publish(this,a);
    if (this.admin && op === "stageDirectory") return stage(this, a);
    if (op === "update") this.update(a);
    else if (op === "create" && !this.admin) this.submit(a);
    else if (op === "region") {
      check(!a.region || regions.includes(a.region));
      db.region = a.region || "";
    } else if (op === "profile") db.profile = profile(a);
    else if (op === "garage") {
      const model = str(a.model);
      check(model);
      db.garage = db.garage.includes(model)
        ? db.garage.filter((m) => m !== model)
        : [model, ...db.garage].slice(0, 100);
    } else if (["save", "cart"].includes(op)) {
      const k = op === "save" ? "saved" : "cart",
        id = str(a.id, 150),
        had = db[k].some((p) => p.id === id);
      db[k] = db[k].filter((p) => p.id !== id);
      if (k === "cart" ? +a.qty > 0 : !had) {
        const p = this.part(id);
        check(p && db[k].length < 100, "Part unavailable or list full.");
        db[k].unshift({
          ...fields(p, "id b pn name cat vehicle"),
          qty: Math.min(999, Math.max(1, Math.floor(+a.qty || 1))),
        });
      }
    } else {
      check(this.admin, "Access denied.", 403);
      manage(this, op, a);
    }
    if (this.user) {
      this.sql.exec(
        "INSERT OR REPLACE INTO buyers VALUES(?,?,?,?)",
        this.user,
        ++this.personalRev,
        enc(fields(db, personal)),
        Math.floor(Date.now() / 1000),
      );
    }
    if (global) {
      const state = { ...db };
      for (const key of [...personal.split(" "), "tickets", "manager"])
        delete state[key];
      if (this.admin) state.tier = db.tier;
      else {
        const prev = parse(
          this.store.one("SELECT data FROM shop WHERE id=1").data,
        );
        if (prev.tier) state.tier = prev.tier;
      }
      check(
        enc(state).length < 1200000,
        "Configuration too large. Split this upload.",
      );
      this.sql.exec(
        "UPDATE shop SET revision=?, data=? WHERE id=1",
        ++this.rev,
        enc(state),
      );
    }
    this.version = this.rev + "/" + this.personalRev;
    this.reviewCache = null;
    // Respond with the newly active catalogue, including changes to visibility.
    if (
      this.admin &&
      ["publishDirectory", "toggle", "product", "upload"].includes(op)
    )
      this.setup(this.user, this.admin, db.region);
    return this.snapshot();
  }
  execute({ method, payload, user, client, admin = false, region }) {
    const sessionOnly = !admin && method === "GET" && ["state", "version"].includes(payload.op);
    this.setup(user, admin, region, sessionOnly);
    if (method === "GET") return this.read(payload);
    if (method === "DELETE" && !admin && user) {
      this.sql.exec("DELETE FROM buyers WHERE id=?", user);
      return { cleared: true };
    }
    check(method === "POST");
    try {
      const response = this.store.storage.transactionSync(() => this.write(payload, client));
      if (admin) this.catalogueCache = null;
      if (admin && payload.op === "publishTata") this.manual = undefined;
      if (admin && payload.op === "publishTrucks") this.trucks = undefined;
      return response;
    } catch (error) {
      this.catalogueCache = null;
      throw error;
    }
  }
}
export function rateBucket(q) {
  let n = 0;
  for (const x of q) n = (n * 31 + x.charCodeAt(0)) % 1024;
  return n;
}
