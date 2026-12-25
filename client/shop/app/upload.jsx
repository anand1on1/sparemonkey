"use client";
import React, { useState as state } from "react";
import { UploadCloud } from "lucide-react";
import { useShop, Select } from "./store";
import { mapping, read } from "./read";
import { numberValue } from "../lib/logic";
import {
  norm,
  tidy,
  cats,
  makes,
  fmt,
  date,
  productTitle,
  brandCode,
} from "../lib/common";
export default function Importer() {
  const { db, post, busy, review } = useShop();
  const [full, tata] = state(null),
    [progress, update] = state("");
  const [vehicle, V] = state("");
  const [data, set] = state(null),
    [error, err] = state(""),
    [brand, B] = state("Tata Motors"),
    [loading, wait] = state(false);
  const priceFile = async (f) => {
    if (!f) return;
    if (f.size > 55000000) {
      err("Select an XLSX file up to 55 MB.");
      return;
    }
    err("");
    tata(null);
    set(null);
    update("Opening the Tata export…");
    try {
      const worker = new Worker("/sb-store/tata-prices.js");
      worker.onmessage = ({ data: d }) => {
        if (d.progress) {
          update(d.progress);
          return;
        }
        if (d.error) err(d.error);
        else tata({ ...d, file: f.name });
        worker.terminate();
        update("");
      };
      worker.onerror = () => {
        worker.terminate();
        err("Unable to process this workbook. Please check the export format.");
        update("");
      };
      const bytes = await f.arrayBuffer();
      worker.postMessage(bytes, [bytes]);
    } catch (e) {
      err(e.message);
      update("");
    }
  };
  const upload = async (f) => {
    if (!f) return;
    if (loading || progress || busy) return;
    tata(null);
    wait(true);
    err("");
    set(null);
    V("");
    try {
      const { best, lines, catalog } = await read(f, update);
      if (catalog) {
        set({ file: f.name, catalog });
        return;
      }
      const pairs = lines[0]
        .map((v, i) =>
          i > 0 && /^WABCO(PN|PARTNO|PARTNUMBER)$/.test(norm(v)) ? i : 0,
        )
        .filter(Boolean);
      if (pairs.length) {
        const refs = new Map(),
          known = new Set(review.links.map((r) => r.slice(0, 3).join("|")));
        let missed = 0;
        for (let i = 1; i < lines.length; i++)
          for (const col of pairs) {
            const a = tidy(lines[i][col - 1]),
              b = tidy(lines[i][col]);
            if (!a && !b) continue;
            if (!a || !b) {
              missed++;
              continue;
            }
            const key = ["WABCO", a, b].join("|");
            if (known.has(key)) {
              missed++;
              continue;
            }
            if (refs.has(key)) refs.get(key)[3]++;
            else
              refs.set(key, [
                "WABCO",
                a,
                b,
                1,
                "Row " + (i + 1) + " · " + f.name,
              ]);
          }
        set({ file: f.name, references: [...refs.values()], missed, pairs });
        return;
      }
      if (lines.length - best - 1 > 10000)
        throw Error(
          "Please split your file into batches of 10,000 rows or fewer.",
        );
      const headers =
        best < 0 ? lines[0].map((_, i) => "Column " + (i + 1)) : lines[best];
      const old = db.imports.find(
        (i) => JSON.stringify(i.headers) === JSON.stringify(headers),
      );
      set({
        file: f.name,
        headers,
        map: old?.mapping || mapping(headers),
        rows: lines.slice(best + 1),
        old: !!old,
      });
    } catch (e) {
      err(e.message);
    } finally {
      wait(false);
      update("");
    }
  };
  const rows = [],
    bad = [],
    seen = new Set();
  if (data?.rows)
    for (const [i, r] of data.rows.entries()) {
      const val = (k) => tidy(r[data.map.indexOf(k)]),
        b = val("brand") || brand;
      const p = {
        b: brandCode(b),
        pn: val("pn"),
        name: val("name"),
        vehicle: val("model") || tidy(vehicle),
      };
      let flag =
        !p.b ||
        !p.pn ||
        (/\.pdf$/i.test(data.file) && (!/\d/.test(p.pn) || p.pn.length > 80)) ||
        /^[-.]+$/.test(p.pn) ||
        (!p.name && !val("mrp") && !val("cost")) ||
        /^\d{16,}$/.test(p.pn);
      for (const k of ["mrp", "cost"])
        if (val(k)) {
          p[k] = numberValue(val(k));
          if (!(p[k] > 0)) flag = true;
        }
      if (val("cat"))
        p.cat = cats.findIndex((c) => norm(c) === norm(val("cat")));
      const key = p.b + "~" + p.pn;
      if (seen.has(key)) flag = true;
      if (flag) {
        bad.push(i + 1);
        continue;
      }
      seen.add(key);
      rows.push(p);
    }
  return (
    <div className="stack">
      <p>
        Upload a model catalogue to generate product names, or update reference
        prices and cross-references.
      </p>

      <label
        className="drop"
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files[0]);
        }}
        onDragOver={(e) => e.preventDefault()}
      >
        <UploadCloud />
        <b>
          {loading
            ? progress || "Reading your file…"
            : "Choose a model PDF, Excel or CSV"}
        </b>
        <small>
          Drop a file here · Text PDFs up to 600 pages · 10,000 products
        </small>
        <input
          type="file"
          disabled={loading || !!progress || busy}
          hidden
          accept=".xlsx,.xls,.csv,.pdf"
          onChange={(e) => {
            upload(e.target.files[0]);
            e.target.value = "";
          }}
        />
      </label>
      {error && <div className="notice red">{error}</div>}
      {data?.catalog && (
        <Catalogue key={data.file} {...data} cancel={() => set(null)} />
      )}
      {data?.references && (
        <>
          <h3>Tata / WABCO cross-references</h3>
          <p>
            {data.pairs.length} column pairs · {data.references.length} new
            unique links · {data.missed} known or incomplete entries skipped.
          </p>
          {data.references.slice(0, 6).map((r) => (
            <small key={r[1] + "|" + r[2]}>
              Tata {r[1]} / WABCO {r[2]}
            </small>
          ))}
          <button
            className="btn primary"
            disabled={busy || !data.references.length}
            onClick={async () => {
              if (
                await post(
                  "references",
                  { file: data.file, rows: data.references },
                  "References queued for review",
                )
              )
                set(null);
            }}
          >
            Send new links to review
          </button>
        </>
      )}
      {data?.rows && (
        <>
          <b>
            {data.file} · {fmt(data.rows.length)} rows
          </b>
          <label className="field">
            Default brand
            <input
              list="brands"
              value={brand}
              onChange={(e) => B(e.target.value)}
            />
          </label>
          <datalist id="brands">
            {Object.values(makes).map((m) => (
              <option key={m}>{m}</option>
            ))}
          </datalist>
          <label className="field">
            Default model for product names (optional)
            <input
              value={vehicle}
              placeholder="e.g. 2528C"
              onChange={(e) => V(e.target.value)}
            />
          </label>
          <h3>{data.old ? "Saved mapping" : "Review mapping"}</h3>
          {data.headers.map((h, i) => (
            <div key={i} className="between">
              <div className="grow">
                {h || "Column " + (i + 1)}
                <small>{String(data.rows[0]?.[i] || "").slice(0, 50)}</small>
              </div>
              <Select
                value={data.map[i] || ""}
                onChange={(e) => {
                  let map = data.map.map((v) =>
                    v === e.target.value ? "" : v,
                  );
                  map[i] = e.target.value;
                  set({ ...data, map });
                }}
              >
                {Object.entries({
                  "": "Ignore",
                  pn: "Part number",
                  name: "Description",
                  brand: "Brand",
                  mrp: "MRP",
                  cost: "Dealer cost",
                  model: "Vehicle",
                  cat: "Category",
                }).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
          ))}
          <div className="notice">
            {fmt(rows.length)} mapped · {fmt(bad.length)} skipped for missing,
            repeated or invalid values. Price-only rows need a matching part.
            Confirm columns carefully for PDFs.
          </div>
          {rows.slice(0, 5).map((p) => (
            <small key={p.pn}>
              {p.b} · {p.pn} · {p.name ? productTitle(p) : "Price revision"} ·
              MRP {p.mrp || "—"}
            </small>
          ))}
          <button
            disabled={busy || !rows.length}
            className="btn primary"
            onClick={async () => {
              if (
                await post(
                  "upload",
                  {
                    file: data.file,
                    rows,
                    headers: data.headers,
                    mapping: data.map,
                  },
                  "Batch applied",
                )
              )
                set(null);
            }}
          >
            Apply to store catalogue
          </button>
        </>
      )}
      {!data && !loading && (
        <>
          {" "}
          <div className="pricefile stack">
            <div className="between wrapline">
              <div>
                <h3>Full Tata price revision</h3>
                <small>
                  Standard 10-column XLSX export · up to 3,50,000 rows
                </small>
              </div>
              <label className="btn dark">
                Choose Tata file
                <input
                  hidden
                  type="file"
                  accept=".xlsx"
                  disabled={!!progress || busy}
                  onChange={(e) => {
                    priceFile(e.target.files[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            {progress && !loading && <p role="status">{progress}</p>}
            {full && (
              <>
                <b>
                  {full.file} · {fmt(full.total)} rows
                </b>
                <div className="notice">
                  {fmt(full.count)} eligible prices ·{" "}
                  {fmt(full.total - full.count)} excluded ·{" "}
                  {full.duplicateCount} repeated codes. Check the sample against
                  your source.
                </div>
                {full.sample.map(([pn, m, c]) => (
                  <small key={pn}>
                    {pn} · MRP ₹{fmt(m / 100)} · Purchase ₹{fmt(c / 100)}
                  </small>
                ))}
                <p>
                  Update exact Tata matches only. The newest enabled revision
                  replaces the previous one. Unmatched records retain base
                  prices. Manual edits and mapped imports take priority. Changed
                  offers need fresh stock confirmation.
                </p>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await post(
                        "pricefile",
                        {
                          prices: full.prices,
                          count: full.count,
                          total: full.total,
                          file: full.file,
                        },
                        "Tata revision applied",
                      )
                    )
                      tata(null);
                  }}
                >
                  Apply reference prices
                </button>
              </>
            )}
          </div>
        </>
      )}
      <h3>Import history</h3>
      {db.imports.length === 0 ? (
        <small>
          New uploads will appear here. The original catalogue is preserved.
        </small>
      ) : (
        db.imports.map((i) => (
          <div key={i.id} className="record between">
            <div>
              <b>{i.file}</b>
              <small>
                {date(i.time)} · {fmt(i.count)}{" "}
                {i.prices ? "price rows" : "applied"} · {fmt(i.skipped)} skipped
                ·{" "}
                {i.enabled
                  ? i.prices &&
                    db.imports.find((v) => v.enabled && v.prices)?.id !== i.id
                    ? "Superseded"
                    : "Active"
                  : "Reverted"}
              </small>
            </div>
            <button
              className="btn outline"
              onClick={() => post("toggle", { id: i.id }, "Catalogue updated")}
            >
              {i.enabled ? "Undo" : "Restore"}
            </button>
          </div>
        ))
      )}
    </div>
  );
}

function Catalogue({ file, catalog, cancel }) {
  const { post, busy } = useShop();
  const [make, setMake] = state(catalog.brand),
    [model, setModel] = state(catalog.model),
    [query, search] = state(""),
    [page, go] = state(0);
  const b = brandCode(make),
    vehicle = tidy(model);
  const rows = catalog.products.map((p) => ({ ...p, b, vehicle }));
  const matches = rows.filter(
    (p) =>
      !query ||
      norm(
        p.pn + " " + p.name + " " + p.evidence[0][1] + " " + productTitle(p),
      ).includes(norm(query)) ||
      norm(productTitle(p)).includes(norm(query)),
  );
  return (
    <div className="modelbatch stack">
      <div className="between">
        <div>
          <div className="eyebrow">Model catalogue</div>
          <h3>{file}</h3>
        </div>
        <button className="link" onClick={cancel}>
          Discard
        </button>
      </div>
      <div className="batchnumbers">
        {[
          [catalog.pages, "Table pages"],
          [catalog.read, "Part entries"],
          [rows.length, "Unique parts"],
          [catalog.read - rows.length, "Repeated codes"],
        ].map(([n, t]) => (
          <div key={t}>
            <b>{fmt(n)}</b>
            <small>{t}</small>
          </div>
        ))}
      </div>
      <div className="fields">
        <label className="field">
          Vehicle brand
          <input
            required
            list="pdfbrands"
            value={make}
            onChange={(e) => setMake(e.target.value)}
          />
        </label>
        <datalist id="pdfbrands">
          {[...Object.values(makes), "Ashok Leyland", "Eicher", "Mahindra"].map(
            (t) => (
              <option key={t}>{t}</option>
            ),
          )}
        </datalist>
        <label className="field">
          Model
          <input
            required
            value={model}
            onChange={(e) => setModel(e.target.value)}
          />
        </label>
      </div>
      <div className="between wrapline">
        <h3>Generated product names</h3>
        <small>
          {fmt(matches.length)} {matches.length === 1 ? "result" : "results"}
        </small>
      </div>
      <input
        className="input"
        aria-label="Search catalogue preview"
        placeholder="Find an alternator, assembly or part number"
        value={query}
        onChange={(e) => {
          search(e.target.value);
          go(0);
        }}
      />
      <div>
        {matches.slice(5 * page, 5 * page + 5).map((p) => (
          <details key={p.pn} className="record draft">
            <summary>
              <b>{productTitle(p)}</b>
              <small>
                {p.pn} · {cats[p.cat]} · PDF page {p.evidence[0][0]}
                {p.evidence.length > 1
                  ? " · " + p.evidence.length + " entries"
                  : ""}
              </small>
            </summary>
            {p.evidence.map(([pg, section, qty, note, description], i) => (
              <small key={i}>
                Page {pg} · {section} · {description}
                {qty ? " · Assembly qty " + qty : ""} {note}
              </small>
            ))}
          </details>
        ))}
      </div>
      {matches.length > 5 && (
        <div className="paging">
          <button onClick={() => go(page - 1)} disabled={!page}>
            Previous
          </button>
          <span>
            Page {page + 1} of {fmt(Math.ceil(matches.length / 5))}
          </span>
          <button
            onClick={() => go(page + 1)}
            disabled={(page + 1) * 5 >= matches.length}
          >
            Next
          </button>
        </div>
      )}
      <div className="notice">
        Check the vehicle and names before saving. All {fmt(rows.length)} parts
        will be matched by brand and part number. Existing prices stay in place.
        Assembly quantities never set stock. {fmt(catalog.rejected)} incomplete
        or non-service lines were excluded.
      </div>
      <button
        className="btn primary"
        disabled={!b || !vehicle || busy || !rows.length}
        onClick={async () => {
          if (await post("upload", { file, rows }, "Model catalogue applied"))
            cancel();
        }}
      >
        Apply {fmt(rows.length)} products to catalogue
      </button>
    </div>
  );
}
