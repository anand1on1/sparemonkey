// SQLite runs in this browser. Never send the raw database to the Worker.
async function packLive(src, SQL) {
  const common =
    "id,b,pn,name,cat,mrp,cost,vehicle,code,extra,moq,source,other";
  const schema = {
    config: "id,rev,data,indexing",
    shoppers: "id,rev,data,updated",
    tickets: "id,buyer,created,data",
    changes: common + ",batch,hidden",
    active: common + ",hidden",
    prices: "batch,pn,mrp,cost",
    sb_journal: "slug,kind,visible,day,updated,story",
    sbx_list:
      "id,kind,buyer,stage,created,expiry,region,pub,seller,lookup,batch,matched,pic",
    sbx_photo: "id,content",
    sbx_lead: "id,lot,created,buyer,details",
  };
  const base = ["config", "shoppers", "tickets", "changes", "active", "prices"];
  const raw = new Uint8Array(await src.arrayBuffer());
  if (new TextDecoder().decode(raw.subarray(0, 15)) !== "SQLite format 3")
    throw Error("Choose the store.sqlite file in the private shop folder.");
  if (raw[18] !== 1 || raw[19] !== 1)
    throw Error(
      "This copy may depend on a transaction log. Obtain a consistent SQLite backup first.",
    );
  const db = new SQL.Database(raw);
  function check(ok, msg) {
    if (!ok) throw Error(msg);
  }
  try {
    db.run("PRAGMA query_only=ON; PRAGMA trusted_schema=OFF");
    const one = (q) => db.exec(q)[0]?.values[0][0];
    check(
      one("PRAGMA quick_check") === "ok",
      "The database integrity check failed. Make a fresh backup.",
    );
    const tables = db
      .exec(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )[0]
      .values.flat();
    check(
      base.every((t) => tables.includes(t)) &&
        tables.every(
          (t) =>
            Object.hasOwn(schema, t) || ["sessions", "throttle"].includes(t),
        ),
      "Unrecognised shop tables. Review this version before staging.",
    );
    const meta = {
        format: 1,
        kind: "live",
        columns: {},
        counts: {},
        chunks: [],
      },
      chunks = [],
      encoder = new TextEncoder();
    let lines = [],
      size = 0;
    async function flush() {
      if (!size) return;
      const bytes = encoder.encode(lines.join(""));
      const hash = await crypto.subtle.digest("SHA-256", bytes);
      meta.chunks.push([
        bytes.length,
        Array.from(new Uint8Array(hash), (x) =>
          x.toString(16).padStart(2, "0"),
        ).join(""),
      ]);
      chunks.push(bytes);
      lines = [];
      size = 0;
    }
    for (const key of tables) {
      if (!Object.hasOwn(schema, key)) continue;
      const columns = (meta.columns[key] = schema[key].split(","));
      const existing = db
        .exec("PRAGMA table_info(" + key + ")")[0]
        .values.map((r) => r[1]);
      check(
        existing.every(
          (c) =>
            columns.includes(c) ||
            (key === "config" && ["pass", "activation"].includes(c)),
        ) && columns.every((c) => existing.includes(c)),
        "Unexpected columns. Review the database first.",
      );
      const stmt = db.prepare(
        "SELECT " + schema[key] + " FROM " + key + " ORDER BY rowid",
      );
      let count = 0,
        seq = 0;
      while (true) {
        const rows = [];
        while (rows.length < (key === "sbx_photo" ? 1 : 64) && stmt.step())
          rows.push(stmt.get());
        if (!rows.length) break;
        if (key === "config")
          check(
            rows.length === 1 && typeof JSON.parse(rows[0][2]) === "object",
            "Invalid store configuration.",
          );
        count += rows.length;
        const line = JSON.stringify([key + "/" + seq++, rows]) + "\n",
          len = encoder.encode(line).length;
        check(
          len <= 970000,
          "A record exceeds the import limit. No data sent.",
        );
        if (size + len > 970000) await flush();
        lines.push(line);
        size += len;
        if (rows.length < (key === "sbx_photo" ? 1 : 64)) break;
      }
      stmt.free();
      check(
        count === one("SELECT COUNT(*) FROM " + key),
        "Incomplete table. Try a fresh backup.",
      );
      meta.counts[key] = count;
    }
    await flush();
    check(meta.counts.config === 1, "Store settings are missing.");
    return new Blob([JSON.stringify(meta) + "\n", ...chunks], {
      type: "application/octet-stream",
    });
  } finally {
    db.close();
  }
}
