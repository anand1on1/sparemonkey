import React, { useState as state, useMemo } from "react";
import { BookOpen, IndianRupee, GitCompare, UploadCloud } from "lucide-react";
import { Catalogue } from "./directory";
import { useShop } from "./store";
import { mapping, read } from "./read";
import { columns, suggest, plan } from "./import-plan";
import {
  names,
  norm,
  fmt,
  date,
  productTitle,
  money,
  cats,
} from "../lib/common";
function BulkTata() {
  const { post, busy } = useShop(),
    [progress, update] = state(""),
    [full, tata] = state(null),
    [error, err] = state("");
  const priceFile = async (f) => {
    if (!f) return;
    if (f.size > 55000000) {
      err("Select an XLSX file up to 55 MB.");
      return;
    }
    err("");
    tata(null);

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
  return (
    <details className="sbPanel">
      <summary>Large Tata Motors export · up to 350,000 rows</summary>
      <p>
        Use the original Tata XLSX export up to 55 MB. The newest enabled Tata
        export replaces the previous full export. Smaller brand lists can be
        applied separately.
      </p>
      <input
        type="file"
        accept=".xlsx"
        disabled={!!progress || busy}
        onChange={(e) => {
          priceFile(e.target.files[0]);
          e.target.value = "";
        }}
      />
      {progress && <p role="status">{progress}</p>}
      {error && <p role="alert">{error}</p>}
      {full && (
        <>
          <strong>
            {fmt(full.count)} prices · {fmt(full.total - full.count)} excluded ·{" "}
            {fmt(full.duplicateCount)} repeated codes
          </strong>
          {full.sample.map(([p, m, c]) => (
            <small key={p}>
              {p} · MRP {money(m / 100)} · Purchase {money(c / 100)}
            </small>
          ))}
          <button
            className="btn dark"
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
                  "Tata prices applied",
                )
              )
                tata(null);
            }}
          >
            Apply reference prices
          </button>
        </>
      )}
    </details>
  );
}
const modes = {
  models: [
    "Model catalogue",
    "Build vehicle fitment and part pages",
    BookOpen,
    "Vehicle brand,Model,Part number,Description,Assembly",
  ],
  prices: [
    "Brand price list",
    "Update OEM and aftermarket rates",
    IndianRupee,
    "Brand,Part number,MRP,Purchase cost,Description",
  ],
  refs: [
    "Cross-references",
    "Link originals to supplier numbers",
    GitCompare,
    "Original brand,Original number,Alternate brand,Alternate number",
  ],
};
function Preview({ kind, rows }) {
  const labels = {
    models: ["Part number", "Generated product title", "Category", "Models"],
    prices: ["Brand", "Part number", "MRP", "Private cost", "Description"],
    refs: [
      "Original brand",
      "Original number",
      "Alternate",
      "Alternate number",
      "Occurrences",
    ],
  }[kind];
  return (
    <div className="sbPreview">
      <table>
        <thead>
          <tr>
            {labels.map((l) => (
              <th key={l}>{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 50).map((r, i) => (
            <tr key={i}>
              {(kind === "models"
                ? [r.pn, productTitle(r), cats[r.cat], r.models.join(", ")]
                : kind === "prices"
                  ? [
                      names(r.b),
                      r.pn,
                      money(r.mrp),
                      r.cost ? money(r.cost) : "Keep current",
                      r.name,
                    ]
                  : [names(r[5]), r[1], r[0], r[2], r[3]]
              ).map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Flow({ kind }) {
  const { post, busy, brandMap, go, db } = useShop();
  const providers = Object.values(brandMap);
  const [data, set] = state(null),
    [file, F] = state(null),
    [error, fail] = state(""),
    [progress, say] = state(""),
    [result, done] = state(null);
  const [head, H] = state(0),
    [brand, B] = state(""),
    [model, M] = state(""),
    [map, fields] = state({}),
    [alt, A] = state(""),
    [extras, more] = state([]);
  const [create, C] = state(false),
    [effective, E] = state(""),
    [confirmed, check] = state(false);
  const titles = (raw, h) =>
    h < 0
      ? Array.from(
          { length: Math.max(...raw.lines.slice(0, 40).map((r) => r.length)) },
          (_, i) => "Column " + (i + 1),
        )
      : raw.lines[h].map((s, i) => s || "Column " + (i + 1));
  const headers = data ? titles(data, head) : [];
  function apply(raw, h, f) {
    const names = titles(raw, h),
      keys = mapping(names),
      guess = suggest(kind, names, keys, providers);
    const prior = db.imports.find(
      (x) =>
        x.layout === kind &&
        JSON.stringify(names) === JSON.stringify(x.headers),
    );
    const fromName = [...providers, "Ashok Leyland", "Tata"]
      .sort((a, b) => b.length - a.length)
      .find((s) => s.length >= 3 && norm(f.name).includes(norm(s)));
    H(h);
    check(false);
    fields(prior?.mapping || guess.map);
    more(prior?.extras || guess.extras);
    A(guess.map.altGuess || "");
    B(raw.catalog?.brand || guess.brand || fromName || "");
    M(raw.catalog?.model || f.name.match(/\b(?:2518|2528C)\b/i)?.[0] || "");
  }
  async function load(f, sheet = 0) {
    if (!f || progress || busy) return;
    set(null);
    F(f);
    fail("");
    done(null);
    say("Reading " + f.name + "…");
    C(false);
    E("");
    try {
      const raw = await read(f, say, sheet, kind);
      if (!raw.lines.length) throw Error("This file contains no data rows.");
      apply(raw, raw.best, f);
      set(raw);
    } catch (e) {
      fail(e.message);
    } finally {
      say("");
    }
  }
  const computed = useMemo(
    () =>
      data &&
      plan({
        kind,
        head,
        lines: data.lines,
        catalog: data.catalog,
        map,
        brand,
        model,
        alt,
        extras,
        providers,
      }),
    [kind, head, data, map, brand, model, alt, extras, brandMap],
  );
  const config = (k, t, v, setter) => (
    <label key={k}>
      {t}
      <input
        value={v}
        placeholder="Use for blank rows"
        list={k === "vehicle" ? undefined : "brand-options"}
        maxLength={k === "vehicle" ? 100 : 50}
        onChange={(e) => setter(e.target.value)}
      />
    </label>
  );
  const column = (k, label, i, setter) => (
    <label key={k}>
      {label}
      <select
        value={i ?? ""}
        onChange={(e) =>
          setter(e.target.value === "" ? undefined : +e.target.value)
        }
      >
        <option value="">Unmapped</option>
        {headers.map((h, j) => (
          <option value={j} key={j}>
            {j + 1} · {h.slice(0, 65)}
          </option>
        ))}
      </select>
    </label>
  );
  async function send() {
    const op = { models: "upload", prices: "priceList", refs: "references" }[
      kind
    ];
    const payload = {
      kind,
      rows: computed.rows,
      file: file.name,
      effective,
      create,
      headers,
      mapping: map,
      extras,
    };
    if (new Blob([JSON.stringify(payload)]).size > 18500000) {
      fail("Split this batch into smaller files.");
      return;
    }
    const res = await post(op, payload, "Import recorded");
    if (res) {
      done(res.imports[0]);
      set(null);
      F(null);
      fail("");
    } else
      fail(
        "Import did not complete. Check the message from the server. You can adjust the mapping and retry.",
      );
  }
  const locked = !!progress || busy;
  return (
    <>
      <div className="sbPanel">
        <div className="between">
          <h3>{modes[kind][0]}</h3>
          <a
            className="link"
            download={"SpareBucket-" + kind + ".csv"}
            href={
              "data:text/csv;charset=utf-8," +
              encodeURIComponent(modes[kind][3] + "\r\n")
            }
          >
            CSV template
          </a>
        </div>
        <p>
          {kind === "models"
            ? "Use a vehicle catalogue such as BharatBenz 2528C or Tata 2518. Match by brand and part number, retain existing descriptions and add compatible models."
            : kind === "prices"
              ? "Update exact brand and part numbers. Leave purchase cost blank to keep the existing cost. Your state discounts stay in place. Unmatched rates remain available for future parts."
              : "Use one alternate per row or one supplier per column. Each new pair goes to the review queue. Only approved matches appear on the shop."}
        </p>
        <label
          className="sbDrop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            load(e.dataTransfer.files[0]);
          }}
        >
          <UploadCloud size={28} style={{ margin: "auto" }} />
          Drop a file here or browse
          <input
            key={String(result?.id)}
            type="file"
            disabled={locked}
            accept=".xlsx,.xls,.csv,.tsv,.pdf"
            onChange={(e) => {
              load(e.target.files[0]);
              e.target.value = "";
            }}
          />
          <small>
            Excel, CSV, TSV or text PDF · 35 MB · 10,000 rows · up to 600 PDF
            pages
          </small>
        </label>
        {progress && <p role="status">{progress}</p>}
        {error && <p role="alert">{error}</p>}
        {result && (
          <div role="status">
            Saved {fmt(result.count)} records from {result.file}.{" "}
            {result.skipped > 0 && fmt(result.skipped) + " omitted."}{" "}
            {kind === "refs" && (
              <button className="link" onClick={() => go("admin", { tab: 3 })}>
                Review matches
              </button>
            )}
          </div>
        )}
      </div>
      <Catalogue />
      {kind === "prices" && <BulkTata />}
      {data && (
        <div
          className="sbPanel"
          onChange={(e) => {
            if (e.target.name !== "confirm") check(false);
          }}
        >
          <h3>Check the source · {file.name}</h3>
          {data.catalog ? (
            <p>
              {fmt(data.catalog.products.length)} distinct parts from{" "}
              {data.catalog.pages} pages. {data.catalog.rejected || 0} rejected
              during extraction.
            </p>
          ) : (
            <>
              <div className="sbFields">
                {data.sheets?.length > 1 && (
                  <label>
                    Worksheet
                    <select
                      value={data.sheet}
                      onChange={(e) => load(file, +e.target.value)}
                    >
                      {data.sheets.map((x, i) => (
                        <option key={x} value={i}>
                          {x}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Column headings
                  <select
                    value={head}
                    onChange={(e) => apply(data, +e.target.value, file)}
                  >
                    <option value={-1}>No header row</option>
                    {data.lines.slice(0, 60).map((r, i) => (
                      <option value={i} key={i}>
                        Row {i + 1} · {r.join(" / ").slice(0, 93)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <details>
                <summary>View original rows</summary>
                <div className="sbPreview">
                  <table>
                    <tbody>
                      {data.lines
                        .slice(Math.max(0, head), head + 6)
                        .map((r, i) => (
                          <tr key={i}>
                            {r.map((v, j) => (
                              <td key={j}>{v}</td>
                            ))}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </details>
              <div className="sbFields">
                {Object.entries(columns[kind]).map(([k, label]) =>
                  column(k, label, map[k], (v) => fields({ ...map, [k]: v })),
                )}
              </div>
            </>
          )}
          <datalist id="brand-options">
            {providers.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </datalist>
          <div className="sbFields">
            {config(
              "b",
              kind === "refs" ? "Default original brand" : "Default brand",
              brand,
              B,
            )}
            {kind === "models" &&
              config("vehicle", "Default vehicle model", model, M)}
            {kind === "refs" &&
              config("alt", "Default alternate brand", alt, A)}
            {kind === "prices" && (
              <label>
                Effective date in India (optional)
                <input
                  type="date"
                  value={effective}
                  onChange={(e) => E(e.target.value)}
                />
              </label>
            )}
          </div>
          {kind === "prices" && (
            <label>
              <input
                type="checkbox"
                checked={create}
                onChange={(e) => C(e.target.checked)}
              />
              Also create missing products with descriptions now
            </label>
          )}
          {kind === "refs" && (
            <>
              {extras.map((r, i) => (
                <div className="sbFields" key={i}>
                  {column("supplier", "Additional number", r.index, (v) =>
                    more(extras.map((x) => (r === x ? { ...r, index: v } : x))),
                  )}
                  {config("alt", "Supplier name", r.brand, (v) =>
                    more(extras.map((x) => (r === x ? { ...r, brand: v } : x))),
                  )}
                  <button
                    className="link"
                    onClick={() => more(extras.filter((x) => x !== r))}
                  >
                    Remove column
                  </button>
                </div>
              ))}
              <button
                className="link"
                onClick={() => more([...extras, { brand: "" }])}
              >
                + Add supplier column
              </button>
            </>
          )}
          <h3>
            {fmt(computed.rows.length)} ready · {fmt(computed.skipped)} excluded
            · {fmt(computed.repeated)} repeats combined
          </h3>
          {computed.errors.length > 0 && (
            <details>
              <summary>Check exclusions · first 40</summary>
              {computed.errors.map(([n, m], i) => (
                <p key={i}>
                  Row {n} · {m}
                </p>
              ))}
            </details>
          )}
          {computed.rows.length > 0 && (
            <>
              <small>Preview of the first 50 records</small>
              <Preview kind={kind} rows={computed.rows} />
            </>
          )}
          {computed.rows.length > 10000 && (
            <p role="alert">
              Split the file into batches of up to 10,000 records.
            </p>
          )}
          <label>
            <input
              name="confirm"
              type="checkbox"
              checked={confirmed}
              onChange={(e) => check(e.target.checked)}
            />
            I checked the brand, column mapping and preview.
          </label>
          <button
            className="btn primary"
            onClick={send}
            disabled={
              !confirmed ||
              locked ||
              !computed.rows.length ||
              computed.rows.length > 10000
            }
          >
            {kind === "models"
              ? "Import vehicle parts"
              : kind === "prices"
                ? "Apply price list"
                : "Send pairs for review"}
          </button>
        </div>
      )}
    </>
  );
}
export default function Importer() {
  const { db, busy, post } = useShop(),
    [kind, choose] = state("models");
  return (
    <div className="sbDesk">
      <div className="sbKinds">
        {Object.entries(modes).map(([key, [title, copy, Icon]]) => (
          <button
            key={key}
            aria-pressed={kind === key}
            onClick={() => choose(key)}
          >
            <Icon size={23} />
            <b>{title}</b>
            <small>{copy}</small>
          </button>
        ))}
      </div>
      <Flow key={kind} kind={kind} />
      <h3>Import history</h3>
      <p>
        Disable a batch to remove its contribution. Later edits and other active
        batches remain.
      </p>
      {!db.imports.length && <p>No extra files imported yet.</p>}
      {db.imports.map((x) => (
        <div className="sbPanel" key={x.id}>
          <div className="between">
            <b>{x.file}</b>
            <button
              className="link"
              disabled={busy}
              onClick={() => post("toggle", { id: x.id }, "Batch updated")}
            >
              {x.enabled ? "Disable" : "Restore"}
            </button>
          </div>
          <small>
            {x.kind ||
              (x.prices
                ? "Tata prices"
                : x.references
                  ? "Cross-references"
                  : "Catalogue")}{" "}
            · {fmt(x.count)} rows · {date(x.time)}{" "}
            {x.directory && " · " + fmt(x.priced) + " priced "}
            {x.effective && " · Effective " + x.effective}{" "}
            {x.added > 0 && " · Created " + fmt(x.added)} ·{" "}
            {!x.enabled
              ? "Disabled"
              : x.directory
                ? db.imports.find((i) => i.directory && i.enabled) === x
                  ? "Live"
                  : "Previous version"
                : "Enabled"}
          </small>
        </div>
      ))}
    </div>
  );
}
