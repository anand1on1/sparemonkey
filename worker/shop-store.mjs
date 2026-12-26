// The protected finder owns this binding. Staged imports cannot publish a shop.
const checks = (ok) => {
  if (!ok) throw new Error("Invalid snapshot or stage");
};
const digest = async (s) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
const keyFor = (word) => {
  let n = 0;
  for (const x of new TextEncoder().encode(word)) n = (n * 31 + x) % 2048;
  return "lookup/" + n;
};
const optional = ["sb_journal", "sbx_list", "sbx_photo", "sbx_lead"];
const tables = ["config", "shoppers", "tickets", "prices", "active", "changes"];
export class ShopDB {
  constructor(storage) {
    this.storage = storage;
    this.sql = storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS snapshots (gen TEXT PRIMARY KEY, meta TEXT NOT NULL, ready INTEGER, created INTEGER)",
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS pieces (gen TEXT, n INTEGER, checksum TEXT, counts TEXT, PRIMARY KEY(gen,n))",
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS records (gen TEXT, k TEXT, payload TEXT, PRIMARY KEY(gen,k))",
    );
  }
  one(q, ...a) {
    return [...this.sql.exec(q, ...a)][0];
  }
  record(gen, k) {
    const row = this.one(
      "SELECT payload FROM records WHERE gen=? AND k=?",
      gen,
      k,
    );
    return row ? JSON.parse(row.payload)[1] : null;
  }
  status() {
    return [
      ...this.sql.exec(
        "SELECT gen,meta,ready FROM snapshots ORDER BY created DESC LIMIT 8",
      ),
    ].map((row) => {
      const { kind, counts, chunks } = JSON.parse(row.meta);
      return {
        gen: row.gen,
        kind,
        ready: !!row.ready,
        counts,
        total: chunks.length,
        received: this.one(
          "SELECT COUNT(*) AS c FROM pieces WHERE gen=?",
          row.gen,
        ).c,
      };
    });
  }
  async start(meta) {
    checks(typeof meta === "string" && meta.length < 100000);
    const m = JSON.parse(meta);
    checks(
      m.format === 1 &&
        ["base", "live"].includes(m.kind) &&
        m.chunks.length > 0 &&
        m.chunks.length < 1000,
    );
    checks(
      m.chunks.every(
        ([len, sha]) =>
          Number.isInteger(len) &&
          len > 0 &&
          len <= 970000 &&
          /^[a-f0-9]{64}$/.test(sha),
      ),
    );
    const fields =
      m.kind === "base"
        ? ["parts", "fit", "unmatchedFit"]
        : [...tables, ...optional.filter((k) => Object.hasOwn(m.counts, k))];
    checks(
      Object.keys(m.counts).length === fields.length &&
        fields.every(
          (f) => Number.isSafeInteger(m.counts[f]) && m.counts[f] >= 0,
        ),
    );
    if (m.kind === "live")
      checks(
        m.counts.config === 1 &&
          m.columns.config.join(",") === "id,rev,data,indexing",
      );
    else
      checks(
        m.counts.parts > 0 &&
          m.columns.parts.join(",") ===
            "id,b,pn,name,cat,mrp,cost,vehicle,code,extra,moq,source,other",
      );
    const gen = await digest(meta);
    this.sql.exec(
      "INSERT OR IGNORE INTO snapshots VALUES(?,?,0,?)",
      gen,
      meta,
      Date.now(),
    );
    return {
      gen,
      received: [...this.sql.exec("SELECT n FROM pieces WHERE gen=?", gen)].map(
        (p) => p.n,
      ),
    };
  }
  manifest(gen, ready = false) {
    checks(typeof gen === "string" && /^[a-f0-9]{64}$/.test(gen));
    const s = this.one("SELECT * FROM snapshots WHERE gen=?", gen);
    checks(s && (!ready || s.ready));
    return JSON.parse(s.meta);
  }
  async stage({ gen, n, text }) {
    const m = this.manifest(gen);
    checks(
      Number.isInteger(n) &&
        m.chunks[n] &&
        typeof text === "string" &&
        text.endsWith("\n"),
    );
    checks(
      new TextEncoder().encode(text).length === m.chunks[n][0] &&
        (await digest(text)) === m.chunks[n][1],
    );
    if (this.one("SELECT n FROM pieces WHERE gen=? AND n=?", gen, n))
      return { n };
    const counts = {};
    const add = (name, c) => (counts[name] = (counts[name] || 0) + c);
    const entries = text
      .slice(0, -1)
      .split("\n")
      .map((line) => {
        const [key, data] = JSON.parse(line);
        checks(typeof key === "string");
        if (m.kind === "base") {
          checks(
            /^(parts\/\d+|lookup\/\d+|catalogue\/(summary|summarySource|reviewSource)|fit\/unmatched)$/.test(
              key,
            ),
          );
          if (key.startsWith("parts/")) {
            checks(
              data.length > 0 &&
                data.length <= 128 &&
                data.every(
                  (p) => p.length === 14 && p[0] === p[1] + "~" + p[2],
                ),
            );
            add("parts", data.length);
            add("fit", data.filter((p) => p[13] != null).length);
          }
          if (key === "fit/unmatched") {
            add("unmatchedFit", Object.keys(data).length);
            add("fit", Object.keys(data).length);
          }
        } else {
          const [table, index] = key.split("/");
          checks(
            (tables.includes(table) || optional.includes(table)) &&
              Object.hasOwn(m.counts, table) &&
              /^\d+$/.test(index) &&
              data.length <= 64 &&
              data.every((r) => r.length === m.columns[table].length),
          );
          add(table, data.length);
        }
        return [key, line];
      });
    const readback = this.storage.transactionSync(() => {
      let restored = "";
      for (const [key, line] of entries) {
        this.sql.exec(
          "INSERT OR IGNORE INTO records VALUES(?,?,?)",
          gen,
          key,
          line,
        );
        const saved = this.one(
          "SELECT payload FROM records WHERE gen=? AND k=?",
          gen,
          key,
        ).payload;
        checks(saved === line);
        restored += saved + "\n";
      }
      return restored;
    });
    const checksum = await digest(readback);
    checks(checksum === m.chunks[n][1]);
    this.sql.exec(
      "INSERT OR IGNORE INTO pieces VALUES(?,?,?,?)",
      gen,
      n,
      checksum,
      JSON.stringify(counts),
    );
    return { n };
  }
  seal(gen) {
    const m = this.manifest(gen);
    const parts = [
      ...this.sql.exec(
        "SELECT n,checksum,counts FROM pieces WHERE gen=? ORDER BY n",
        gen,
      ),
    ];
    checks(parts.length === m.chunks.length);
    const totals = {};
    parts.forEach(({ n, checksum, counts }, i) => {
      checks(n === i && m.chunks[i][1] === checksum);
      for (const [k, v] of Object.entries(JSON.parse(counts)))
        totals[k] = (totals[k] || 0) + v;
    });
    for (const [k, v] of Object.entries(m.counts))
      checks(v === (totals[k] || 0));
    if (m.kind === "base") {
      const summary = this.record(gen, "catalogue/summary");
      checks(
        summary.size === 128 &&
          summary.starts.length === Math.ceil(totals.parts / 128),
      );
      checks(
        this.record(gen, "catalogue/summarySource").total === totals.parts &&
          this.record(gen, "catalogue/reviewSource"),
      );
    } else checks(JSON.parse(this.record(gen, "config/0")[0][2]));
    this.sql.exec("UPDATE snapshots SET ready=1 WHERE gen=?", gen);
    return { verified: true, counts: m.counts };
  }
  // Read-only indexed lookup. A protected operator can check staged data before cutover.
  find(gen, query, skippedBlocks = null) {
    const manifest = this.manifest(gen, true);
    checks(manifest.kind === "base");
    const { starts, size } = this.record(gen, "catalogue/summary");
    const cache = new Map();
    const block = (n) => {
      if (!cache.has(n)) cache.set(n, this.record(gen, "parts/" + n));
      return cache.get(n);
    };
    const row = (i) => block(Math.floor(i / size))[i % size];
    const list = (key) => {
      const a = this.record(gen, keyFor(key))?.[key] || [];
      let i = 0;
      return a.map((delta) => (i += delta));
    };
    const q = String(query.q || "")
      .trim()
      .toUpperCase()
      .slice(0, 90);
    const code = q.replace(/[^A-Z0-9]/g, "");
    const words = q.split(/\s+/).filter(Boolean);
    const terms = [];
    if (query.brand) terms.push("b" + query.brand);
    if (query.vehicle) terms.push("v" + query.vehicle);
    if (query.cat != null && query.cat !== "") terms.push("c" + query.cat);
    const numeric = code.length >= 5 && /\d/.test(code) && !q.includes(" ");
    if (numeric) terms.push("p" + code.slice(0, 5));
    else
      for (const w of words)
        if (/^[A-Z][A-Z0-9]+$/.test(w)) terms.push("n" + w.slice(0, 4));
    const sets = terms.map(list).sort((a, b) => a.length - b.length);
    const first = sets.shift();
    const filters = sets.map((s) => new Set(s));
    const out = (query.before || []).map((id) => ({ id }));
    let skip = Math.min(50000, Math.max(0, +query.page || 0)) * 12;
    if (out.length) {
      let len = Math.min(out.length, skip);
      out.splice(0, len);
      skip -= len;
    }
    // Resolve sparse edits against sorted block boundaries. Loading every
    // skipped block for page 1000 would exhaust the text search budget.
    const changed = new Set();
    if (!q) for (const id of query.exclude || []) {
      let lo = 0, hi = starts.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (starts[mid] <= id) lo = mid + 1;
        else hi = mid;
      }
      if (lo) changed.add(lo - 1);
    }
    for (
      let i = 0;
      i < (first?.length ?? manifest.counts.parts) && out.length < 13;
      i++
    ) {
      const n = first ? first[i] : i;
      if (filters.some((set) => !set.has(n))) continue;
      if (!q && skip) {
        const group = Math.floor(n / size);
        if (!changed.has(group)) {
          skip--;
          continue;
        }
        if (skippedBlocks) {
          // The caller owns this map for a single immutable catalogue revision.
          // Never mix text-search exclusions into the unfiltered positions.
          if (!skippedBlocks.has(group)) {
            const excluded = new Set();
            block(group).forEach(([id], i) => {
              if (query.exclude.has(id)) excluded.add(i);
            });
            skippedBlocks.set(group, excluded);
            cache.delete(group);
          }
          if (!skippedBlocks.get(group).has(n % size)) skip--;
          continue;
        }
      }
      if (q && cache.size > 96) break;
      const p = row(n);
      if (query.exclude?.has(p[0])) continue;
      const haystack = (p[3] + " " + p[2] + " " + p[9]).toUpperCase();
      if (
        numeric
          ? !p[8].startsWith(code)
          : !words.every((w) => haystack.includes(w))
      )
        continue;
      if (skip) {
        skip--;
        continue;
      }
      out.push({
        id: p[0],
        b: p[1],
        pn: p[2],
        name: p[3].replace(/\s*\(SUPPLIER\b[^)]*\)/gi, ""),
        cat: p[4],
        vehicle: p[7],
      });
    }
    if (query.after && out.length < 13)
      for (const id of query.after) {
        if (skip) {
          skip--;
          continue;
        }
        out.push({ id });
        if (out.length === 13) break;
      }
    return { list: out.slice(0, 12), more: out.length > 12 };
  }
  async run(data) {
    switch (data.action) {
      case "start":
        return this.start(data.meta);
      case "chunk":
        return this.stage(data);
      case "verify":
        return this.seal(data.gen);
      case "search":
        return this.find(data.gen, data);
      default:
        throw Error("Unsupported action");
    }
  }
}
