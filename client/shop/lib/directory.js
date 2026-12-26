import { norm, tidy } from "./common.js";
import { category } from "../app/model.js";
export const size = 96,
  bins = 256;
export const idOf = ([b, pn]) => b + "~" + pn;
export function bucket(key) {
  let h = 0;
  for (const c of key) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  return "i" + (h & (bins - 1));
}
export const words = (s) => s.toUpperCase().match(/[A-Z0-9]+/g) || [];
export const codes = (row) => [row[1], ...row[8]].map(norm).filter(Boolean);
export function validRow(row) {
  if (!Array.isArray(row) || row.length !== 10) return false;
  const [b, pn, name, detail, period, mrp, price, high, refs, cat] = row;
  const validString = (s, n) =>
    typeof s === "string" &&
    s === tidy(s) &&
    s.length <= n &&
    !/https?:\/\/|www\.|@/i.test(s);
  return (
    validString(b, 50) &&
    validString(pn, 80) &&
    !!norm(pn) &&
    !/[|~?]/.test(pn) &&
    validString(name, 350) &&
    !!name &&
    validString(detail, 500) &&
    validString(period, 24) &&
    [mrp, price, high].every((n) => Number.isFinite(n) && n >= 0 && n < 1e7) &&
    !(mrp && price) &&
    (!high || (price > 0 && high > price)) &&
    Array.isArray(refs) &&
    refs.length <= 40 &&
    refs.every((s) => validString(s, 80)) &&
    Number.isInteger(cat) &&
    cat >= 0 &&
    cat < 12
  );
}
// Build on the administrator's device. No original price sheets are uploaded.
export function prepare({ format, rows }) {
  if (
    format !== "SpareBucket/1" ||
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 100000
  )
    throw Error("Choose a prepared SpareBucket catalogue.");
  const sorted = rows
    .map((r, i) => {
      if (!Array.isArray(r) || r.length !== 9)
        throw Error("Invalid row " + (i + 1));
      const [b, , name, detail] = r;
      const cat =
        {
          "JAI Spring": 4,
          Philips: 5,
          "India Pistons": 3,
          SKF: 9,
          Timken: 9,
          NRB: 9,
          Monroe: 4,
        }[b] ?? category(name, detail);
      const row = [...r, cat];
      if (!validRow(row)) throw Error("Check product row " + (i + 1));
      return row;
    })
    .sort((a, b) => (idOf(a) < idOf(b) ? -1 : 1));
  const entries = [],
    index = Array.from({ length: bins }, () => Object.create(null)),
    counts = Object.create(null);
  let priced = 0;
  sorted.forEach((row, n) => {
    if (n && idOf(row) === idOf(sorted[n - 1]))
      throw Error("Duplicate product code in " + row[0]);
    const [b, pn, name, detail, , mrp, price, , , cat] = row;
    counts[b] = (counts[b] || 0) + 1;
    if (mrp || price) priced++;
    if (n % size === 0)
      entries.push(["p" + n / size, sorted.slice(n, n + size)]);
    const keys = new Set(["b" + b, "c" + cat, "e" + norm(pn)]);
    for (const code of codes(row)) {
      keys.add("r" + code);
      for (let i = 2; i <= Math.min(5, code.length); i++)
        keys.add("p" + code.slice(0, i));
    }
    for (const w of words([b, pn, name, detail].join(" "))) {
      for (let i = 2; i <= Math.min(4, w.length); i++)
        keys.add("n" + w.slice(0, i));
    }
    for (const key of keys) (index[+bucket(key).slice(1)][key] ??= []).push(n);
  });
  index.forEach((data, i) => entries.push(["i" + i, data]));
  const batches = [];
  let bytes = 0;
  for (const entry of entries) {
    const len = new TextEncoder().encode(JSON.stringify(entry)).length + 1;
    if (len > 800000)
      throw Error("Catalogue index too large. Split the selection.");
    if (!bytes || bytes + len > 800000) {
      batches.push([]);
      bytes = 0;
    }
    batches.at(-1).push(entry);
    bytes += len;
  }
  return { batches, total: rows.length, counts, priced };
}
